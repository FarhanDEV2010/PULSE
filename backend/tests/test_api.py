import asyncio
import json

import httpx
import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.secrets import secret_store
from app.database.models import Experiment, ExperimentRun, FailureClassification, Provider
from app.providers.base import ProviderAdapter, ProviderError
from app.services.experiments import execute_experiment


def launch(client, configured, **extra):
    payload = {"suite_id":configured["suite"]["id"], "model_ids":[m["id"] for m in configured["models"]],
               "repetitions":2, **extra}
    response = client.post("/api/v1/experiments", json=payload)
    assert response.status_code == 202, response.text
    return client.get(f"/api/v1/experiments/{response.json()['id']}").json()


def test_health_empty_overview(client):
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/health").json()["database"] == "connected"
    overview = client.get("/api/v1/overview").json()
    assert overview["runs_count"] == overview["models_count"] == 0
    assert overview["mean_latency_ms"] is None
    assert overview["total_estimated_cost"] is None


def test_credentials_encrypted_and_not_returned(client, db_factory):
    secret = "never-return-this-key"
    response = client.post("/api/v1/providers", json={"name":"Test", "kind":"deepseek",
                          "base_url":"https://gateway.invalid/prefix", "api_key":secret})
    assert response.status_code == 201
    assert secret not in response.text and "encrypted_api_key" not in response.text
    assert secret not in client.get("/api/v1/providers").text
    with db_factory() as db:
        provider = db.get(Provider, response.json()["id"])
        assert provider.encrypted_api_key != secret
        assert secret_store.decrypt(provider.encrypted_api_key) == secret


@pytest.mark.parametrize("url", ["file:///etc/passwd", "https://user:key@host.invalid/v1", "https://host.invalid?key=secret", "http://", "ftp://host.invalid"])
def test_bad_provider_urls_do_not_echo_credentials(client, url):
    response = client.post("/api/v1/providers", json={"name":"bad", "kind":"openai",
                          "base_url":url,"api_key":"validation-secret"})
    assert response.status_code == 422
    assert "validation-secret" not in response.text
    assert "input" not in response.json()["detail"][0]


def test_benchmark_multiple_models_and_real_metrics(client, configured, mock_generation, db_factory):
    exp = launch(client,configured)
    assert len(exp["id"]) == 36 and exp["status"] == "completed"
    assert len(exp["runs"]) == 4
    assert exp["execution_parameters"]["conditions_hash"]
    assert "encrypted_api_key" not in str(exp) and "secret-fixture" not in str(exp)
    assert exp["execution_parameters"]["cases"][0]["prompt"] == "فقط بنویس: شیراز"
    for run in exp["runs"]:
        assert run["response"] == "شیراز"
        assert run["score"] == 100
        assert run["latency_ms"] >= 0
        assert run["ttft_ms"] is None
        assert run["input_tokens"] == 10 and run["output_tokens"] == 3
        assert run["estimated_cost"] == pytest.approx(32/1_000_000)
    dna = client.get(f"/api/v1/models/{configured['models'][0]['id']}/dna").json()
    assert dna["observed_runs"] == 2 and dna["success_rate"] == 1
    assert dna["mean_score"] == 100 and dna["exact_response_consistency"] == 1
    assert dna["measured_categories"]["persian_comprehension"] == 100
    with db_factory() as db:
        assert len(db.scalars(select(ExperimentRun)).all()) == 4


def test_unknown_usage_does_not_invent_cost(client, configured, monkeypatch):
    async def generate(self,prompt,parameters=None):
        return {"text":"شیراز","input_tokens":None,"output_tokens":None,"provider_metadata":{}}
    monkeypatch.setattr(ProviderAdapter,"generate",generate)
    exp = launch(client,configured,repetitions=1)
    assert all(r["estimated_cost"] is None and r["input_tokens"] is None for r in exp["runs"])
    assert client.get("/api/v1/overview").json()["total_estimated_cost"] is None


def test_provider_failure_saved_with_evidence(client,configured,monkeypatch,db_factory):
    async def generate(self,prompt,parameters=None):
        raise ProviderError("Provider request timed out", category="timeout")
    monkeypatch.setattr(ProviderAdapter,"generate",generate)
    exp = launch(client,configured,repetitions=1)
    assert exp["status"] == "completed_with_errors"
    assert all(run["status"]=="error" and run["score"] is None for run in exp["runs"])
    run = exp["runs"][0]
    assert run["failure_categories"] == ["timeout"]
    report=client.get(f"/api/v1/runs/{run['id']}/autopsy").json()
    assert report["supporting_evidence"][0]["category"] == "timeout"
    assert report["possible_explanations"][0]["confidence"] == "possible_explanation"


def test_json_syntax_failure_keeps_semantic_score_unscored(client,configured,monkeypatch):
    suite=client.post("/api/v1/benchmarks",json={"name":"JSON","cases":[{"name":"Object","category":"structured_output","prompt":"return JSON","evaluation_method":"none"}]}).json()
    async def generate(self,prompt,parameters=None):
        return {"text":"not json", "input_tokens":None,"output_tokens":None,"provider_metadata":{}}
    monkeypatch.setattr(ProviderAdapter,"generate",generate)
    exp=launch(client,configured,suite_id=suite["id"],repetitions=1)
    assert exp["runs"][0]["score"] is None
    assert "invalid_structured_output" in exp["runs"][0]["failure_categories"]


def test_experiment_input_and_terminal_cancel(client,configured,mock_generation):
    ids=[m["id"] for m in configured["models"]]
    response=client.post("/api/v1/experiments",json={"suite_id":configured["suite"]["id"],"model_ids":[ids[0],ids[0]]})
    assert response.status_code==422
    assert client.post("/api/v1/experiments",json={"suite_id":configured["suite"]["id"],"model_ids":[9999]}).status_code==422
    exp=launch(client,configured,repetitions=1)
    assert client.post(f"/api/v1/experiments/{exp['id']}/cancel").status_code==409
    assert client.get("/api/v1/experiments/missing").status_code==404


@pytest.mark.asyncio
async def test_queued_cancel_never_requests_provider(db_factory,configured,client,monkeypatch):
    with db_factory() as db:
        exp=Experiment(suite_id=configured["suite"]["id"],status="cancelling",model_ids=[configured["models"][0]["id"]],execution_parameters={})
        db.add(exp); db.commit(); exp_id=exp.id
    await execute_experiment(exp_id)
    with db_factory() as db:
        assert db.get(Experiment,exp_id).status=="cancelled"
        assert not db.scalars(select(ExperimentRun)).all()


def test_streaming_genuine_ttft_and_unknown_tokens(client,configured,monkeypatch):
    async def stream(self,prompt,parameters=None):
        yield "شی"
        yield "راز"
    monkeypatch.setattr(ProviderAdapter,"generate_stream",stream)
    exp=launch(client,configured,repetitions=1,stream=True)
    assert exp["status"]=="completed"
    for run in exp["runs"]:
        assert run["ttft_ms"] is not None and run["ttft_ms"]>=0
        assert run["output_tokens"] is None and run["estimated_cost"] is None


def test_explicit_streaming_conditions_reach_transport_and_preserve_failed_history(client, configured, monkeypatch, db_factory):
    requests = []
    def handler(request):
        assert request.url.path == "/custom/v7/chat/completions"
        payload = json.loads(request.content)
        requests.append(payload)
        assert payload["max_tokens"] == 8
        if not payload.get("stream"):
            return httpx.Response(400, json={"error": {"type": "upstream_error", "message": "secret-fixture-not-real"}})
        return httpx.Response(200, content='data: {"choices":[{"delta":{"content":"شیراز"}}]}\n\ndata: [DONE]\n\n'.encode(),
                              headers={"Content-Type": "text/event-stream"})
    original = httpx.AsyncClient
    def factory(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return original(*args, **kwargs)
    monkeypatch.setattr(httpx, "AsyncClient", factory)
    parameters = {"max_tokens": 8}
    failed = launch(client, configured, repetitions=1, request_parameters=parameters)
    assert failed["status"] == "completed_with_errors"
    assert len(requests) == 2  # exactly once per model; no automatic fallback
    assert all(run["error"] == "Provider returned HTTP 400 [type=upstream_error]" for run in failed["runs"])
    assert "secret-fixture-not-real" not in str(failed)
    successful = launch(client, configured, repetitions=1, stream=True, request_parameters=parameters)
    assert successful["status"] == "completed" and len(successful["runs"]) == 2
    assert len(requests) == 4 and all(payload["stream"] is True for payload in requests[2:])
    assert successful["execution_parameters"]["stream"] is True
    assert successful["execution_parameters"]["request_parameters"] == parameters
    assert successful["execution_parameters"]["conditions_hash"] != failed["execution_parameters"]["conditions_hash"]
    for run in successful["runs"]:
        assert run["status"] == "success" and run["response"] == "شیراز"
        assert run["score"] == 100 and run["ttft_ms"] is not None
        assert run["input_tokens"] is run["output_tokens"] is run["estimated_cost"] is None
    assert client.get(f"/api/v1/experiments/{failed['id']}").json() == failed
    with db_factory() as db:
        assert len(db.scalars(select(ExperimentRun)).all()) == 4


def test_prompt_variations_are_recorded(client,configured,mock_generation):
    case=configured["suite"]["cases"][0]
    exp=launch(client,configured,repetitions=1,prompt_variations={str(case["id"]):["لطفاً فقط بنویس: شیراز"]})
    assert len(exp["runs"])==4
    assert {r["prompt_variant"] for r in exp["runs"]}=={"original","variation_1"}


def test_workspace_auth_gate(client,monkeypatch):
    monkeypatch.setattr(settings,"admin_token","test-workspace-token")
    assert client.get("/api/v1/providers").status_code==401
    assert client.get("/api/v1/health").status_code==200
    assert client.get("/api/v1/providers",headers={"X-Pulse-Admin-Token":"test-workspace-token"}).status_code==200


def test_rate_limit(client,monkeypatch):
    monkeypatch.setattr(settings,"rate_limit_per_minute",1)
    # Middleware buckets may already include requests; all that matters is rate enforcement.
    client.get("/api/v1/providers")
    assert client.get("/api/v1/providers").status_code==429
