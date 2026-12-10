import csv
import io
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query, Response
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.api.schemas import (ArenaCreate, ArenaStart, ArenaVote, ComparisonCreate, ExperimentCreate,
                             ExperimentOut, ModelCreate, ModelOut, OptimizerRequest,
                             ProviderCreate, ProviderOut, RegressionRequest, SuiteCreate, SuiteOut)
from app.benchmark.snapshot import build_snapshot
from app.core.config import settings
from app.core.secrets import secret_store
from app.database.models import (ArenaSession, BenchmarkCase, BenchmarkSuite, Experiment,
                                 ExperimentRun, FailureClassification, ModelConfig, Provider,
                                 PublicReport)
from app.database.session import get_db
from app.intelligence.arena import arena_payload, arena_statistics, list_arena_sessions, start_blind_session
from app.intelligence.observable import comparisons, dna, optimize, regression_history
from app.services.experiments import execute_experiment
from app.providers.base import ProviderError, get_adapter

router = APIRouter()
logger = logging.getLogger("pulse.api")


def require_admin(x_pulse_admin_token: str | None = Header(default=None)) -> None:
    if settings.admin_token and x_pulse_admin_token != settings.admin_token:
        raise HTTPException(status_code=401, detail="Authentication required")


def serialize_model(model: ModelConfig) -> dict:
    return {"id": model.id, "provider_id": model.provider_id, "provider_name": model.provider.name,
            "provider_kind": model.provider.kind, "name": model.name,
            "model_identifier": model.model_identifier, "capabilities": model.capabilities,
            "input_price_per_million": model.input_price_per_million,
            "output_price_per_million": model.output_price_per_million, "enabled": model.enabled}


def serialize_run(run: ExperimentRun) -> dict:
    case = run.response_metadata.get("case_snapshot", {})
    model = run.response_metadata.get("model_snapshot", {})
    return {"id": run.id, "experiment_id": run.experiment_id, "case_id": run.case_id,
            "case_name": case.get("name", run.benchmark_case.name), "category": case.get("category", run.benchmark_case.category),
            "model_id": run.model_id, "model_name": model.get("name", run.model.name),
            "model_identifier": model.get("model_identifier", run.model.model_identifier), "repetition": run.repetition,
            "prompt_variant": run.prompt_variant, "status": run.status, "response": run.response,
            "error": run.error, "latency_ms": run.latency_ms, "ttft_ms": run.ttft_ms,
            "input_tokens": run.input_tokens, "output_tokens": run.output_tokens,
            "estimated_cost": run.estimated_cost, "score": run.score,
            "score_method": run.score_method, "failure_categories": run.failure_categories,
            "created_at": run.created_at.isoformat()}


def serialize_experiment(exp: Experiment, include_runs: bool = True) -> dict:
    return {"id": exp.id, "suite_id": exp.suite_id, "status": exp.status,
            "repetitions": exp.repetitions, "model_ids": exp.model_ids,
            "execution_parameters": exp.execution_parameters, "created_at": exp.created_at.isoformat(),
            "started_at": exp.started_at.isoformat() if exp.started_at else None,
            "completed_at": exp.completed_at.isoformat() if exp.completed_at else None,
            "error": exp.error,
            "runs": [serialize_run(run) for run in exp.runs] if include_runs else []}


def suite_dict(suite: BenchmarkSuite) -> dict:
    return {"id": suite.id, "name": suite.name, "description": suite.description,
            "is_public": suite.is_public, "created_at": suite.created_at.isoformat(), "cases": suite.cases}


def load_experiment(db: Session, experiment_id: str) -> Experiment:
    experiment = db.scalar(select(Experiment).options(
        selectinload(Experiment.runs).selectinload(ExperimentRun.model),
        selectinload(Experiment.runs).selectinload(ExperimentRun.benchmark_case),
    ).where(Experiment.id == experiment_id))
    if not experiment:
        raise HTTPException(404, "Experiment not found")
    return experiment


@router.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(select(1))
    return {"status": "ok", "service": "pulse-api", "database": "connected", "job_backend": settings.job_backend}


@router.post("/providers", response_model=ProviderOut, status_code=201, dependencies=[Depends(require_admin)])
def create_provider(payload: ProviderCreate, db: Session = Depends(get_db)):
    provider = Provider(name=payload.name, kind=payload.kind, base_url=payload.base_url,
                        encrypted_api_key=secret_store.encrypt(payload.api_key))
    db.add(provider)
    db.commit()
    db.refresh(provider)
    return provider


@router.get("/providers", response_model=list[ProviderOut])
def list_providers(db: Session = Depends(get_db)):
    return db.scalars(select(Provider).order_by(Provider.id.desc())).all()


@router.post("/providers/{provider_id}/test", dependencies=[Depends(require_admin)])
async def test_provider(provider_id: int, db: Session = Depends(get_db)):
    provider = db.get(Provider, provider_id)
    if not provider:
        raise HTTPException(404, "Provider not found")
    try:
        adapter = get_adapter(provider.kind, provider.base_url,
                              secret_store.decrypt(provider.encrypted_api_key), "")
        return await adapter.validate_connection()
    except ValueError as exc:
        raise HTTPException(422, "Stored provider credential is not usable") from exc


@router.post("/providers/{provider_id}/models/refresh", dependencies=[Depends(require_admin)])
async def refresh_models(provider_id: int, db: Session = Depends(get_db)):
    provider = db.get(Provider, provider_id)
    if not provider:
        raise HTTPException(404, "Provider not found")
    try:
        adapter = get_adapter(provider.kind, provider.base_url,
                              secret_store.decrypt(provider.encrypted_api_key), "")
        return {"models": await adapter.list_models()}
    except ProviderError as exc:
        raise HTTPException(502, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, "Stored provider credential is not usable") from exc


@router.post("/models", response_model=ModelOut, status_code=201, dependencies=[Depends(require_admin)])
def create_model(payload: ModelCreate, db: Session = Depends(get_db)):
    provider = db.get(Provider, payload.provider_id)
    if not provider:
        raise HTTPException(404, "Provider not found")
    model = ModelConfig(**payload.model_dump())
    db.add(model)
    db.commit()
    db.refresh(model)
    db.refresh(model, attribute_names=["provider"])
    return serialize_model(model)


@router.get("/models", response_model=list[ModelOut])
def list_models(db: Session = Depends(get_db)):
    models = db.scalars(select(ModelConfig).options(selectinload(ModelConfig.provider)).order_by(ModelConfig.id)).all()
    return [serialize_model(model) for model in models]


@router.get("/models/{model_id}/dna")
def model_dna(model_id: int, db: Session = Depends(get_db)):
    model = db.scalar(select(ModelConfig).options(selectinload(ModelConfig.provider)).where(ModelConfig.id == model_id))
    if not model:
        raise HTTPException(404, "Model not found")
    return dna(db, model)


@router.post("/benchmarks", response_model=SuiteOut, status_code=201, dependencies=[Depends(require_admin)])
def create_suite(payload: SuiteCreate, db: Session = Depends(get_db)):
    suite = BenchmarkSuite(name=payload.name, description=payload.description, is_public=payload.is_public)
    suite.cases = [BenchmarkCase(**case.model_dump()) for case in payload.cases]
    db.add(suite)
    db.commit()
    db.refresh(suite)
    return suite_dict(suite)


@router.get("/benchmarks", response_model=list[SuiteOut])
def list_suites(db: Session = Depends(get_db)):
    suites = db.scalars(select(BenchmarkSuite).options(selectinload(BenchmarkSuite.cases)).order_by(BenchmarkSuite.id)).all()
    return [suite_dict(suite) for suite in suites]


@router.get("/benchmarks/{suite_id}", response_model=SuiteOut)
def get_suite(suite_id: int, db: Session = Depends(get_db)):
    suite = db.scalar(select(BenchmarkSuite).options(selectinload(BenchmarkSuite.cases)).where(BenchmarkSuite.id == suite_id))
    if not suite:
        raise HTTPException(404, "Benchmark suite not found")
    return suite_dict(suite)


@router.post("/experiments", response_model=ExperimentOut, status_code=202, dependencies=[Depends(require_admin)])
def create_experiment(payload: ExperimentCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    if len(set(payload.model_ids)) != len(payload.model_ids):
        raise HTTPException(422, "Model IDs must be unique")
    suite = db.scalar(select(BenchmarkSuite).options(selectinload(BenchmarkSuite.cases)).where(BenchmarkSuite.id == payload.suite_id))
    if not suite:
        raise HTTPException(404, "Benchmark suite not found")
    if not suite.cases:
        raise HTTPException(422, "Benchmark suite must contain at least one test case")
    model_ids = list(dict.fromkeys(payload.model_ids))
    models = db.scalars(select(ModelConfig).options(selectinload(ModelConfig.provider)).where(
        ModelConfig.id.in_(model_ids), ModelConfig.enabled.is_(True))).all()
    if len(models) != len(model_ids):
        raise HTTPException(422, "One or more models do not exist or are disabled")
    variants = sum(len(payload.prompt_variations.get(case.id, [])) for case in suite.cases)
    total_runs = (len(suite.cases) + variants) * payload.repetitions * len(model_ids)
    if set(payload.prompt_variations) - {case.id for case in suite.cases}:
        raise HTTPException(422, "Prompt variations must reference cases in this suite")
    if total_runs > settings.max_experiment_runs:
        raise HTTPException(422, f"Experiment exceeds the {settings.max_experiment_runs}-run safety limit")
    snapshot = build_snapshot(suite, models, payload)
    experiment = Experiment(suite_id=suite.id, status="queued", repetitions=payload.repetitions,
                            model_ids=model_ids, execution_parameters=snapshot)
    db.add(experiment)
    db.commit()
    db.refresh(experiment)
    if settings.job_backend == "redis":
        from app.services.jobs import enqueue
        try:
            enqueue(experiment.id)
        except Exception as exc:
            experiment.status = "failed"
            experiment.error = "Job queue unavailable; no provider requests were sent"
            experiment.completed_at = datetime.now(timezone.utc)
            db.commit()
            raise HTTPException(503, experiment.error) from exc
    else:
        background_tasks.add_task(execute_experiment, experiment.id)
    return serialize_experiment(experiment)


@router.get("/experiments")
def list_experiments(limit: int = Query(default=50, ge=1, le=200), db: Session = Depends(get_db)):
    experiments = db.scalars(select(Experiment).order_by(Experiment.created_at.desc()).limit(limit)).all()
    return [serialize_experiment(exp, include_runs=False) for exp in experiments]


@router.get("/experiments/{experiment_id}", response_model=ExperimentOut)
def get_experiment(experiment_id: str, db: Session = Depends(get_db)):
    return serialize_experiment(load_experiment(db, experiment_id))


@router.post("/experiments/{experiment_id}/cancel", dependencies=[Depends(require_admin)])
def cancel_experiment(experiment_id: str, db: Session = Depends(get_db)):
    exp = db.get(Experiment, experiment_id)
    if not exp:
        raise HTTPException(404, "Experiment not found")
    if exp.status not in {"queued", "running"}:
        raise HTTPException(409, f"Experiment cannot be cancelled in {exp.status} state")
    exp.status = "cancelling"
    db.commit()
    return {"id": exp.id, "status": exp.status}


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    providers = db.scalars(select(Provider)).all()
    models = db.scalars(select(ModelConfig)).all()
    experiments = db.scalars(select(Experiment).order_by(Experiment.created_at.desc())).all()
    runs = db.scalars(select(ExperimentRun)).all()
    successful = [r for r in runs if r.status == "success"]
    latencies = [r.latency_ms for r in successful if r.latency_ms is not None]
    costs = [r.estimated_cost for r in successful if r.estimated_cost is not None]
    return {"providers_count": len(providers), "models_count": len(models), "experiments_count": len(experiments),
            "runs_count": len(runs), "mean_latency_ms": sum(latencies) / len(latencies) if latencies else None,
            "total_estimated_cost": sum(costs) if costs and len(costs) == len(successful) else None,
            "recent_experiments": [serialize_experiment(e, include_runs=False) for e in experiments[:8]],
            "recent_alerts": [], "notice": "An empty or missing metric means no measured data is available."}


@router.post("/comparisons")
def compare(payload: ComparisonCreate, db: Session = Depends(get_db)):
    experiment = load_experiment(db, payload.experiment_id)
    try:
        return comparisons(db, experiment, payload.model_ids)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("/optimizer")
def optimizer(payload: OptimizerRequest, experiment_id: str = Query(..., min_length=36, max_length=36), db: Session = Depends(get_db)):
    experiment = load_experiment(db, experiment_id)
    try:
        return optimize(db, experiment, payload.category, payload.min_quality, payload.max_cost, payload.priorities)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/regressions")
def regressions(minimum_samples: int = Query(default=3, ge=2, le=10000), db: Session = Depends(get_db)):
    return regression_history(db, minimum_samples)


@router.get("/runs/{run_id}/autopsy")
def autopsy(run_id: int, db: Session = Depends(get_db)):
    run = db.scalar(select(ExperimentRun).options(selectinload(ExperimentRun.model), selectinload(ExperimentRun.benchmark_case)).where(ExperimentRun.id == run_id))
    if not run:
        raise HTTPException(404, "Run not found")
    failures = db.scalars(select(FailureClassification).where(FailureClassification.run_id == run_id)).all()
    snapshot = run.response_metadata.get("case_snapshot", {})
    model = run.response_metadata.get("model_snapshot", {})
    return {"run_id": run.id, "experiment_id": run.experiment_id, "model_identifier": model.get("model_identifier", run.model.model_identifier),
            "test_case": {"id": run.case_id, "name": snapshot.get("name", run.benchmark_case.name),
                          "category": snapshot.get("category", run.benchmark_case.category),
                          "prompt": snapshot.get("prompt", run.benchmark_case.prompt),
                          "expected_behavior": snapshot.get("expected_answer", run.benchmark_case.expected_answer)
                                               or snapshot.get("evaluation_criteria", run.benchmark_case.evaluation_criteria)},
            "response": run.response, "status": run.status, "error": run.error, "failure_categories": run.failure_categories,
            "supporting_evidence": [{"category": f.category, "evidence": f.evidence, "confidence": f.confidence} for f in failures],
            "possible_explanations": [{"text": "The observed output did not satisfy the configured check; this is not a confirmed root cause.", "confidence": "possible_explanation"}] if failures else [],
            "recommended_follow_up": "Repeat the same case with controlled repetitions and add a neighboring case that isolates the suspected behavior." if failures else "No deterministic failure evidence was recorded.",
            "methodology": "Autopsy shows stored prompts, responses, and deterministic evidence. Possible explanations are not verified causes."}


@router.get("/experiments/{experiment_id}/adaptive-suggestions")
def adaptive_suggestions(experiment_id: str, db: Session = Depends(get_db)):
    experiment = load_experiment(db, experiment_id)
    failed = [run for run in experiment.runs if run.failure_categories]
    counts = {}
    for run in failed:
        for category in run.failure_categories:
            counts[category] = counts.get(category, 0) + 1
    suggestions = []
    templates = {
        "invalid_structured_output": ("structured_output", "Add varied JSON schemas, nested values, and extra-text checks to see whether formatting failures generalize."),
        "reference_mismatch": ("instruction_following", "Add paraphrased and boundary cases to distinguish one reference miss from a broader instruction-following weakness."),
        "timeout": ("reliability", "Repeat with the same conditions and a bounded timeout to separate transient provider failure from a repeatable latency issue."),
        "provider_error": ("reliability", "Repeat the connection and generation checks while recording provider status; this is an infrastructure signal, not a model-quality score."),
    }
    for failure, count in sorted(counts.items(), key=lambda item: -item[1]):
        if failure in templates:
            category, rationale = templates[failure]
            suggestions.append({"trigger": failure, "observed_count": count, "suggested_category": category,
                                "rationale": rationale, "status": "recommendation_only"})
    return {"experiment_id": experiment_id, "suggestions": suggestions,
            "methodology": "Suggestions are generated from observed deterministic failure labels and are not proof of a weakness. Approval is required before creating a new benchmark."}


@router.post("/arena/sessions", dependencies=[Depends(require_admin)])
def create_arena(payload: ArenaCreate, db: Session = Depends(get_db)):
    from app.intelligence.arena import create_arena_session
    if not db.get(Experiment, payload.experiment_id):
        raise HTTPException(404, "Experiment not found")
    try:
        session = create_arena_session(db, payload.experiment_id, payload.run_id_a, payload.run_id_b)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if not session:
        raise HTTPException(404, "Experiment not found")
    return arena_payload(db, session)


@router.get("/arena/experiments")
def arena_experiments(db: Session = Depends(get_db)):
    rows = db.scalars(select(Experiment).where(Experiment.status.in_(["completed", "completed_with_errors"]))
                      .order_by(Experiment.created_at.desc()).limit(200)).all()
    # A blind client need not download model snapshots or pre-vote response mappings.
    return [{"id": row.id, "status": row.status, "created_at": row.created_at.isoformat(),
             "suite_name": row.execution_parameters.get("suite_name", ""),
             "case_count": row.execution_parameters.get("case_count", 0)} for row in rows if len(row.model_ids) >= 2]


@router.post("/arena/sessions/start", dependencies=[Depends(require_admin)])
def start_arena(payload: ArenaStart, db: Session = Depends(get_db)):
    if not db.get(Experiment, payload.experiment_id):
        raise HTTPException(404, "Experiment not found")
    try:
        return arena_payload(db, start_blind_session(db, payload.experiment_id))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/arena/experiments/{experiment_id}/sessions")
def arena_sessions(experiment_id: str, db: Session = Depends(get_db)):
    if not db.get(Experiment, experiment_id):
        raise HTTPException(404, "Experiment not found")
    return list_arena_sessions(db, experiment_id)


@router.get("/arena/sessions/{session_id}")
def get_arena(session_id: str, db: Session = Depends(get_db)):
    session = db.get(ArenaSession, session_id)
    if not session:
        raise HTTPException(404, "Arena session not found")
    return arena_payload(db, session)


@router.post("/arena/sessions/{session_id}/vote", dependencies=[Depends(require_admin)])
def vote_arena(session_id: str, payload: ArenaVote, db: Session = Depends(get_db)):
    session = db.get(ArenaSession, session_id)
    if not session:
        raise HTTPException(404, "Arena session not found")
    claimed = db.execute(update(ArenaSession).where(ArenaSession.id == session_id, ArenaSession.voted_at.is_(None))
                         .values(choice=payload.choice, confidence=payload.confidence, voted_at=datetime.now(timezone.utc)))
    if not claimed.rowcount:
        db.rollback()
        raise HTTPException(409, "Arena session has already been voted")
    db.commit()
    db.refresh(session)
    return arena_payload(db, session)


@router.get("/arena/experiments/{experiment_id}/statistics")
def arena_stats(experiment_id: str, db: Session = Depends(get_db)):
    if not db.get(Experiment, experiment_id):
        raise HTTPException(404, "Experiment not found")
    return arena_statistics(db, experiment_id)


@router.get("/models/{model_id}/export")
def export_model_runs(model_id: int, format: str = Query(pattern="^(json|csv)$"), db: Session = Depends(get_db)):
    model = db.get(ModelConfig, model_id)
    if not model:
        raise HTTPException(404, "Model not found")
    runs = db.scalars(select(ExperimentRun).options(selectinload(ExperimentRun.model), selectinload(ExperimentRun.benchmark_case))
                      .where(ExperimentRun.model_id == model_id).order_by(ExperimentRun.created_at)).all()
    records = [serialize_run(run) for run in runs]
    if format == "json":
        return records
    output = io.StringIO()
    fields = list(records[0]) if records else ["id", "experiment_id", "case_id", "case_name", "category", "model_id", "model_name", "model_identifier", "repetition", "prompt_variant", "status", "response", "error", "latency_ms", "ttft_ms", "input_tokens", "output_tokens", "estimated_cost", "score", "score_method", "failure_categories", "created_at"]
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for record in records:
        writer.writerow({key: str(value) if isinstance(value, (list, dict)) else value for key, value in record.items()})
    return Response(output.getvalue(), media_type="text/csv", headers={"Content-Disposition": f"attachment; filename=pulse-model-{model_id}.csv"})


@router.get("/experiments/{experiment_id}/report.pdf")
def report_pdf(experiment_id: str, db: Session = Depends(get_db)):
    experiment = load_experiment(db, experiment_id)
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen.canvas import Canvas
    except ImportError as exc:
        raise HTTPException(503, "PDF support is not installed") from exc
    buffer = io.BytesIO()
    canvas = Canvas(buffer, pagesize=letter)
    _, height = letter
    y = height - 50
    canvas.setTitle(f"PULSE experiment {experiment.id}")
    canvas.setFont("Helvetica-Bold", 15)
    canvas.drawString(50, y, "PULSE — Observable benchmark report")
    y -= 25
    canvas.setFont("Helvetica", 9)
    for line in [f"Experiment: {experiment.id}", f"Status: {experiment.status}", f"Created: {experiment.created_at.isoformat()}",
                 f"Conditions hash: {experiment.execution_parameters.get('conditions_hash', 'unknown')}",
                 "Scores are user-configured deterministic checks; no hidden reasoning is measured."]:
        canvas.drawString(50, y, line[:130])
        y -= 14
    y -= 8
    for run in experiment.runs:
        if y < 55:
            canvas.showPage(); y = height - 50; canvas.setFont("Helvetica", 9)
        line = f"{run.model.name} | {run.benchmark_case.name} | {run.status} | score={run.score if run.score is not None else 'unscored'} | latency={run.latency_ms if run.latency_ms is not None else 'unknown'} ms"
        canvas.drawString(50, y, line[:130]); y -= 13
    canvas.save()
    return Response(buffer.getvalue(), media_type="application/pdf",
                    headers={"Content-Disposition": f"attachment; filename=pulse-{experiment.id}.pdf"})
