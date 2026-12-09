import asyncio
import logging
import time
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.secrets import secret_store
from app.database.models import Experiment, ExperimentRun, FailureClassification, Provider
from app.database.session import SessionLocal
from app.evaluation.deterministic import evaluate_response
from app.providers.base import ProviderError, get_adapter

log = logging.getLogger("pulse.worker")


def should_cancel(experiment_id: str) -> bool:
    with SessionLocal() as db:
        status = db.scalar(select(Experiment.status).where(Experiment.id == experiment_id))
        return status in {None, "cancelling", "cancelled"}


async def request_with_cancellation(experiment_id: str, request):
    task = asyncio.create_task(request)
    try:
        while not task.done():
            done, _ = await asyncio.wait({task}, timeout=0.25)
            if not done and should_cancel(experiment_id):
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
                return None
        return await task
    finally:
        if not task.done():
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)


async def collect_response(adapter, prompt: str, parameters: dict, stream: bool) -> dict:
    if not stream:
        return await adapter.generate(prompt, parameters)
    start = time.perf_counter()
    ttft = None
    chunks = []
    async for chunk in adapter.generate_stream(prompt, parameters):
        if ttft is None:
            ttft = (time.perf_counter() - start) * 1000
        chunks.append(chunk)
    return {"text": "".join(chunks), "input_tokens": None, "output_tokens": None,
            "ttft_ms": ttft, "provider_metadata": {"transport": "stream", "usage": "Not reported by streaming adapter"}}


async def execute_experiment(experiment_id: str) -> None:
    with SessionLocal() as db:
        # Atomic claim prevents duplicate Redis deliveries from consuming duplicate provider credits.
        claimed = db.execute(update(Experiment).where(Experiment.id == experiment_id, Experiment.status == "queued")
                             .values(status="running", started_at=datetime.now(timezone.utc)))
        db.commit()
        if not claimed.rowcount:
            exp = db.get(Experiment, experiment_id)
            if exp and exp.status == "cancelling":
                exp.status, exp.completed_at = "cancelled", datetime.now(timezone.utc)
                db.commit()
            return
        exp = db.get(Experiment, experiment_id)
        snapshot = exp.execution_parameters
        repetitions = exp.repetitions
    failures, cancelled = 0, False
    try:
        for case in snapshot["cases"]:
            variants = [("original", case["prompt"])] + [(f"variation_{i+1}", prompt)
                for i, prompt in enumerate(snapshot.get("prompt_variations", {}).get(str(case["id"]), []))]
            for model in snapshot["models"]:
                for variant, prompt in variants:
                    for repetition in range(1, repetitions + 1):
                        if should_cancel(experiment_id):
                            cancelled = True
                            break
                        started = time.perf_counter()
                        result, error = None, None
                        evidence = []
                        try:
                            with SessionLocal() as db:
                                provider = db.get(Provider, model["provider_id"])
                                key = secret_store.decrypt(provider.encrypted_api_key)
                            if snapshot.get("stream") and model.get("capabilities", {}).get("streaming") is False:
                                raise ProviderError("Streaming is explicitly disabled for this model", category="unsupported_operation")
                            adapter = get_adapter(model["kind"], model["base_url"], key,
                                                  model["model_identifier"], settings.request_timeout_seconds)
                            result = await request_with_cancellation(experiment_id,
                                asyncio.wait_for(collect_response(adapter, prompt, snapshot.get("request_parameters", {}), snapshot.get("stream", False)),
                                                 timeout=settings.request_timeout_seconds))
                            if result is None:
                                cancelled = True
                                break
                        except (TimeoutError, ProviderError) as exc:
                            error = "Provider request timed out" if isinstance(exc, TimeoutError) else str(exc)
                            category = "timeout" if isinstance(exc, TimeoutError) else exc.category
                            evidence = [{"category": category, "evidence": error, "confidence": "observed_transport_failure"}]
                        except Exception as exc:
                            error = f"Execution failed ({type(exc).__name__}); check configuration"
                            evidence = [{"category": "provider_error", "evidence": error, "confidence": "observed_execution_failure"}]
                        latency = (time.perf_counter() - started) * 1000
                        evaluation = evaluate_response(case, result["text"]) if result else None
                        evidence.extend(evaluation.failures if evaluation else [])
                        if result is None:
                            failures += 1
                        cost = None
                        input_tokens = result.get("input_tokens") if result else None
                        output_tokens = result.get("output_tokens") if result else None
                        if all(value is not None for value in (input_tokens, output_tokens, model["input_price_per_million"], model["output_price_per_million"])):
                            cost = (input_tokens * model["input_price_per_million"] + output_tokens * model["output_price_per_million"]) / 1_000_000
                        with SessionLocal() as db:
                            run = ExperimentRun(
                                experiment_id=experiment_id, case_id=case["id"], model_id=model["id"],
                                repetition=repetition, prompt_variant=variant, status="success" if result else "error",
                                response=result["text"] if result else None, error=error,
                                latency_ms=latency, ttft_ms=result.get("ttft_ms") if result else None,
                                input_tokens=input_tokens, output_tokens=output_tokens, estimated_cost=cost,
                                score=evaluation.score if evaluation else None,
                                score_method=evaluation.method if evaluation else "unscored",
                                failure_categories=[e["category"] for e in evidence],
                                response_metadata={"provider": result.get("provider_metadata", {}) if result else {},
                                                   "case_snapshot": {**case, "prompt": prompt}, "model_snapshot": model,
                                                   "json_valid": evaluation.json_valid if evaluation else None,
                                                   "conditions_hash": snapshot["conditions_hash"]},
                            )
                            db.add(run)
                            db.flush()
                            db.add_all([FailureClassification(run_id=run.id, **item) for item in evidence])
                            db.commit()
                    if cancelled: break
                if cancelled: break
            if cancelled: break
        with SessionLocal() as db:
            exp = db.get(Experiment, experiment_id)
            exp.status = "cancelled" if cancelled or exp.status == "cancelling" else ("completed_with_errors" if failures else "completed")
            exp.completed_at = datetime.now(timezone.utc)
            db.commit()
    except Exception as exc:
        log.error("experiment_failed", extra={"experiment_id": experiment_id, "exception_type": type(exc).__name__})
        with SessionLocal() as db:
            exp = db.get(Experiment, experiment_id)
            if exp:
                exp.status = "failed"
                exp.error = f"Experiment execution interrupted ({type(exc).__name__})"
                exp.completed_at = datetime.now(timezone.utc)
                db.commit()
