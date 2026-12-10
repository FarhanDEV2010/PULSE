import json

import httpx
import pytest

from app.providers.base import ProviderAdapter, ProviderError, UnsupportedOperation, get_adapter
from app.evaluation.deterministic import evaluate_response
from app.intelligence.observable import diff


def transport(monkeypatch, handler):
    from httpx._client import AsyncClient
    original=AsyncClient
    def factory(*args,**kwargs):
        kwargs["transport"]=httpx.MockTransport(handler)
        return original(*args,**kwargs)
    monkeypatch.setattr(httpx,"AsyncClient",factory)


@pytest.mark.asyncio
async def test_generation_respects_exact_endpoint_and_usage(monkeypatch):
    def handler(request):
        assert str(request.url)=="https://gateway.invalid/api/v4/chat/completions"
        assert request.headers["Authorization"]=="Bearer secret"
        assert json.loads(request.content)["temperature"]==0
        return httpx.Response(200,json={"choices":[{"message":{"content":"ok"},"finish_reason":"stop"}],
                                       "usage":{"prompt_tokens":4,"completion_tokens":2},"model":"observed-revision"})
    transport(monkeypatch,handler)
    adapter=get_adapter("deepseek","https://gateway.invalid/api/v4","secret","configured-model")
    out=await adapter.generate("prompt",{"temperature":0})
    assert out["text"]=="ok" and out["output_tokens"]==2
    assert out["provider_metadata"]["reported_model"]=="observed-revision"
    assert adapter.get_capabilities()["model_features"]=={}


@pytest.mark.asyncio
@pytest.mark.parametrize("status",[400,401,429,500,302])
async def test_http_errors_hide_provider_body(monkeypatch,status):
    transport(monkeypatch,lambda request:httpx.Response(status,text="secret in upstream exception body"))
    with pytest.raises(ProviderError) as err:
        await ProviderAdapter("https://test.invalid","credential","m").generate("private")
    assert "secret in upstream" not in str(err.value)


@pytest.mark.asyncio
async def test_unsupported_model_list_is_not_faked(monkeypatch):
    transport(monkeypatch,lambda request:httpx.Response(404))
    adapter=ProviderAdapter("https://test.invalid/v1","key","m")
    assert (await adapter.validate_connection())["unsupported"] is True
    with pytest.raises(UnsupportedOperation): await adapter.list_models()


@pytest.mark.asyncio
async def test_malformed_completion_and_usage(monkeypatch):
    transport(monkeypatch,lambda request:httpx.Response(200,json={"choices":[]}))
    with pytest.raises(ProviderError):
        await ProviderAdapter("https://test.invalid","key","m").generate("x")


@pytest.mark.asyncio
async def test_stream_events_and_malformed_failure(monkeypatch):
    sse='data: {"choices":[{"delta":{"content":"سلام"}}]}\n\ndata: [DONE]\n\n'
    transport(monkeypatch,lambda request:httpx.Response(200,content=sse.encode(),headers={"Content-Type":"text/event-stream"}))
    assert [chunk async for chunk in ProviderAdapter("https://test.invalid","key","m").generate_stream("x")]==["سلام"]
    transport(monkeypatch,lambda request:httpx.Response(200,content=b'data: nonsense\n\n'))
    with pytest.raises(ProviderError):
        _=[chunk async for chunk in ProviderAdapter("https://test.invalid","key","m").generate_stream("x")]


@pytest.mark.asyncio
async def test_catalog_success_is_not_generation_verification_and_never_retries(monkeypatch):
    requests = []
    def handler(request):
        requests.append((request.method, request.url.path))
        if request.method == "GET":
            return httpx.Response(200, json={"data": [{"id": "configured-model"}]})
        assert json.loads(request.content) == {
            "model": "configured-model", "messages": [{"role": "user", "content": "private"}],
        }
        return httpx.Response(400, json={"error": {"type": "upstream_error", "message": "private credential"}})
    transport(monkeypatch, handler)
    adapter = ProviderAdapter("https://test.invalid/v1", "credential", "configured-model")
    connection = await adapter.validate_connection()
    assert connection["ok"] is True
    assert "generation capabilities are not yet verified" in connection["message"]
    with pytest.raises(ProviderError, match=r"Provider returned HTTP 400 \[type=upstream_error\]") as err:
        await adapter.generate("private")
    assert err.value.status_code == 400
    assert "credential" not in str(err.value) and "private" not in str(err.value)
    assert requests == [("GET", "/v1/models"), ("POST", "/v1/chat/completions")]


@pytest.mark.asyncio
@pytest.mark.parametrize("stream", [False, True])
async def test_http_diagnostics_accept_only_fixed_tokens_and_discard_bodies(monkeypatch, stream):
    transport(monkeypatch, lambda request: httpx.Response(400, json={"error": {
        "type": "invalid_request_error", "code": "unsupported_parameter", "param": "max_tokens",
        "message": "private prompt; Authorization: Bearer credential", "extra": "private headers",
    }}))
    adapter = ProviderAdapter("https://test.invalid/v1", "credential", "model")
    with pytest.raises(ProviderError) as err:
        if stream:
            _ = [text async for text in adapter.generate_stream("private prompt")]
        else:
            await adapter.generate("private prompt")
    assert str(err.value) == "Provider returned HTTP 400 [type=invalid_request_error; code=unsupported_parameter; param=max_tokens]"
    assert err.value.status_code == 400
    transport(monkeypatch, lambda request: httpx.Response(400, json={"error": {
        "type": "credential", "code": "private-prompt", "param": "Authorization", "message": "max_tokens"}}))
    with pytest.raises(ProviderError) as err:
        if stream:
            _ = [text async for text in adapter.generate_stream("private prompt")]
        else:
            await adapter.generate("private prompt")
    assert str(err.value) == "Provider returned HTTP 400"


@pytest.mark.asyncio
async def test_explicit_streaming_only_gateway_keeps_exact_parameters_and_no_fallback(monkeypatch):
    requests = []
    def handler(request):
        payload = json.loads(request.content)
        requests.append(payload)
        if not payload.get("stream"):
            return httpx.Response(400, json={"error": {"type": "upstream_error"}})
        return httpx.Response(200, content=b'data: {"choices":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n\n',
                              headers={"Content-Type": "text/event-stream"})
    transport(monkeypatch, handler)
    adapter = ProviderAdapter("https://test.invalid/v1", "credential", "configured-model")
    with pytest.raises(ProviderError):
        await adapter.generate("prompt", {"max_tokens": 8})
    assert len(requests) == 1  # no hidden retry, mode change or second spend
    assert [text async for text in adapter.generate_stream("prompt", {"max_tokens": 8})] == ["OK"]
    assert requests == [
        {"model": "configured-model", "messages": [{"role": "user", "content": "prompt"}], "max_tokens": 8},
        {"model": "configured-model", "messages": [{"role": "user", "content": "prompt"}], "max_tokens": 8, "stream": True},
    ]


@pytest.mark.asyncio
@pytest.mark.parametrize("stream", [False, True])
async def test_oversized_error_body_has_no_diagnostic_tokens(monkeypatch, stream):
    body = json.dumps({"error": {"type": "upstream_error", "message": "x" * 20000}})
    transport(monkeypatch, lambda request: httpx.Response(400, content=body.encode()))
    adapter = ProviderAdapter("https://test.invalid/v1", "credential", "model")
    with pytest.raises(ProviderError) as err:
        if stream:
            _ = [text async for text in adapter.generate_stream("private")]
        else:
            await adapter.generate("private")
    assert str(err.value) == "Provider returned HTTP 400"


def test_reference_normalization_and_json_are_separate():
    case={"evaluation_method":"exact_match","expected_answer":"شیراز", "category":"general"}
    assert evaluate_response(case,"  شیراز  ").score==100
    failed=evaluate_response(case,"تهران")
    assert failed.score==0 and failed.failures[0]["category"]=="reference_mismatch"
    assert evaluate_response({"evaluation_method":"none","category":"structured_output"},'{"a":1}').score is None
    assert evaluate_response({"evaluation_method":"none","category":"structured_output"},'{"a":NaN}').json_valid is False
    assert evaluate_response({"evaluation_method":"none","category":"structured_output"},'```json\n{}\n```').json_valid is False


def test_lexical_diff_is_explicit_not_semantic():
    result=diff("blue red","blue green")
    assert result["lexical_similarity"]==pytest.approx(1/3)
    assert result["only_in_a"]==["red"] and result["only_in_b"]==["green"]
    assert "semantic" in result["methodology"]
