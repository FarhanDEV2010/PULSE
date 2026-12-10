import random
from collections import Counter, defaultdict
from datetime import datetime, timezone
from itertools import combinations
from statistics import mean
import json
from decimal import Decimal
import unicodedata
import re

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.models import Experiment, ExperimentRun


def avg(values):
    known = [value for value in values if value is not None]
    return mean(known) if known else None


def diff(a: str, b: str) -> dict:
    def tokens(text):
        return set(re.findall(r"\w+", unicodedata.normalize("NFC", text).casefold()))
    left, right = tokens(a), tokens(b)
    union = left | right
    def reject_constant(_value):
        raise ValueError("Non-finite JSON constant")
    def json_equal(left, right):
        # Both JSON number forms parse as Decimal; booleans stay distinct.
        if type(left) is not type(right):
            return False
        if isinstance(left, dict):
            return left.keys() == right.keys() and all(json_equal(left[key], right[key]) for key in left)
        if isinstance(left, list):
            return len(left) == len(right) and all(json_equal(a, b) for a, b in zip(left, right))
        return left == right
    canonical_equal = None
    try:
        parse = lambda text: json.loads(text, parse_constant=reject_constant, parse_int=Decimal, parse_float=Decimal)
        canonical_equal = json_equal(parse(a), parse(b))
    except (ValueError, TypeError, RecursionError):
        pass
    return {"lexical_similarity": len(left & right) / len(union) if union else 1,
            "only_in_a": sorted(left - right), "only_in_b": sorted(right - left),
            "identical": a == b, "canonical_json_equal": canonical_equal,
            "line_count_a": len(a.splitlines()), "line_count_b": len(b.splitlines()),
            "methodology": "Unicode NFC word-set Jaccard overlap, literal equality and JSON equality. These do not measure semantic equivalence, contradictions, or factual correctness."}


def load_runs(db: Session, experiment_id: str | None = None, model_id: int | None = None):
    statement = select(ExperimentRun).options(selectinload(ExperimentRun.benchmark_case), selectinload(ExperimentRun.model))
    if experiment_id:
        statement = statement.where(ExperimentRun.experiment_id == experiment_id)
    if model_id:
        statement = statement.where(ExperimentRun.model_id == model_id)
    return list(db.scalars(statement.order_by(ExperimentRun.id)).all())


def model_summary(rows) -> dict:
    success = [r for r in rows if r.status == "success"]
    costs = [r.estimated_cost for r in rows]
    return {"observed_runs": len(rows), "successful_runs": len(success),
            "scored_samples": sum(r.score is not None for r in success),
            "success_rate": len(success) / len(rows) if rows else None,
            "mean_score": avg(r.score for r in success),
            "mean_latency_ms": avg(r.latency_ms for r in success),
            "mean_ttft_ms": avg(r.ttft_ms for r in success),
            "total_estimated_cost": sum(costs) if costs and all(c is not None for c in costs) else None,
            "known_estimated_cost": sum(c for c in costs if c is not None) if any(c is not None for c in costs) else None,
            "cost_coverage": sum(c is not None for c in costs),
            "input_tokens": sum(r.input_tokens for r in success if r.input_tokens is not None) if any(r.input_tokens is not None for r in success) else None,
            "output_tokens": sum(r.output_tokens for r in success if r.output_tokens is not None) if any(r.output_tokens is not None for r in success) else None,
            "mean_end_to_end_output_tokens_per_second": avg(r.output_tokens / (r.latency_ms/1000) for r in success if r.output_tokens is not None and r.latency_ms and r.latency_ms > 0)}


def dna(db: Session, model) -> dict:
    rows = load_runs(db, model_id=model.id)
    categories = defaultdict(list)
    for row in rows:
        category = row.response_metadata.get("case_snapshot", {}).get("category", row.benchmark_case.category)
        categories[category].append(row)
    json_rows = [row for row in rows if row.response_metadata.get("json_valid") is not None]
    repeated = defaultdict(list)
    for row in rows:
        if row.status == "success":
            repeated[(row.experiment_id, row.case_id, row.prompt_variant)].append(row.response)
    consistency = [max(Counter(outputs).values())/len(outputs) for outputs in repeated.values() if len(outputs) >= 2]
    summaries = {category: model_summary(group) for category, group in categories.items()}
    snapshots = []
    for exp_id in dict.fromkeys(r.experiment_id for r in rows):
        exp = db.get(Experiment, exp_id)
        group = [r for r in rows if r.experiment_id == exp_id]
        snapshots.append({"experiment_id": exp.id, "timestamp": exp.created_at.isoformat(),
                          "conditions_hash": exp.execution_parameters.get("conditions_hash"), **model_summary(group)})
    return {"model_id":model.id,"model_name":model.name,"model_identifier":model.model_identifier,
            "provider":model.provider.name, **model_summary(rows),
            "mean_output_tokens_per_second": None,
            "json_validity_rate": sum(r.response_metadata["json_valid"] for r in json_rows)/len(json_rows) if json_rows else None,
            "exact_response_consistency": avg(consistency),
            "measured_categories": {key: value["mean_score"] for key,value in summaries.items() if value["mean_score"] is not None},
            "category_samples": summaries, "history": snapshots,
            "limitations": ["Profile aggregates describe this workspace's observations, not universal model intelligence; categories and scoring methods may differ.",
                            "TTFT is measured only from streamed text events; output token rates divide reported output tokens by full request time, not generation-only time.",
                            "Consistency is repeated exact-response frequency, not semantic similarity. Unknown cost/usage remain null. No hidden reasoning is collected."]}


def comparisons(db: Session, experiment: Experiment, model_ids: list[int]) -> dict:
    if len(set(model_ids)) != len(model_ids) or not set(model_ids).issubset(experiment.model_ids):
        raise ValueError("Choose distinct models included in this experiment")
    rows = [r for r in load_runs(db, experiment.id) if r.model_id in model_ids]
    grouped = defaultdict(list)
    for row in rows:
        grouped[(row.case_id, row.repetition, row.prompt_variant)].append(row)
    pairs = []
    for (case_id, repetition, variant), group in grouped.items():
        group.sort(key=lambda run: model_ids.index(run.model_id))
        for a,b in combinations(group,2):
            snapshot = a.response_metadata.get("case_snapshot", {})
            pairs.append({"case_id":case_id,"case_name":snapshot.get("name", a.benchmark_case.name),
                          "prompt":snapshot.get("prompt", a.benchmark_case.prompt),"repetition":repetition,"variant":variant,
                          "run_a_id":a.id,"run_b_id":b.id,"model_a_id":a.model_id,"model_b_id":b.model_id,
                          "model_a":a.response_metadata.get("model_snapshot", {}).get("name", a.model.name),
                          "model_b":b.response_metadata.get("model_snapshot", {}).get("name", b.model.name),"response_a":a.response,"response_b":b.response,
                          "score_a":a.score,"score_b":b.score,"status_a":a.status,"status_b":b.status,
                          "error_a":a.error,"error_b":b.error,
                          "diff":diff(a.response,b.response) if a.response is not None and b.response is not None else None})
    return {"experiment_id":experiment.id, "comparisons":pairs,
            "model_summaries":[{"model_id":mid,"model_name":next((r.model.name for r in rows if r.model_id==mid),str(mid)),
                                **model_summary([r for r in rows if r.model_id==mid])} for mid in model_ids],
            "methodology":"Matched case, prompt variant, repetition, and experiment. Lexical overlap is not semantic evaluation."}


def run_signature(experiment: Experiment, category: str | None = None) -> set[tuple]:
    """Expected recorded matrix from immutable cases, variants, and repetitions."""
    snapshot = experiment.execution_parameters
    return {(case["id"], repetition, variant)
            for case in snapshot.get("cases", []) if category is None or case["category"] == category
            for repetition in range(1, experiment.repetitions + 1)
            for variant in ["original"] + [f"variation_{i + 1}" for i, _ in
                enumerate(snapshot.get("prompt_variations", {}).get(str(case["id"]), []))]}


def optimize(db: Session, experiment: Experiment, category: str, min_quality: float | None,
             max_cost: float | None, priorities: dict) -> dict:
    rows = [r for r in load_runs(db,experiment.id) if r.response_metadata.get("case_snapshot",{}).get("category",r.benchmark_case.category)==category]
    groups = defaultdict(list)
    for row in rows:
        groups[row.model_id].append(row)
    candidates, excluded = [], []
    signatures = [{(r.case_id,r.repetition,r.prompt_variant) for r in group} for group in groups.values()]
    expected = run_signature(experiment, category)
    if not expected:
        return {"recommendations":[],"excluded":[],"notice":"No recorded cases match this category."}
    if set(groups) != set(experiment.model_ids) or any(signature != expected for signature in signatures):
        return {"recommendations":[],"excluded":[],"notice":"Incomplete matched run matrix; wait for all models to finish the same cases."}
    for mid,group in groups.items():
        stats = model_summary(group)
        quality = stats["mean_score"]
        cost = stats["total_estimated_cost"]/len(group) if stats["total_estimated_cost"] is not None else None
        item = {"model_id":mid,"model_name":group[0].model.name,**stats,
                "mean_cost_per_run":cost,"evaluated_at":max(r.created_at for r in group).isoformat()}
        reason = None
        if quality is None: reason = "No scored samples"
        elif min_quality is not None and quality < min_quality: reason = "Below minimum quality"
        elif max_cost is not None and (cost is None or cost>max_cost): reason = "Unknown cost or over budget"
        elif priorities.get("cost",0)>0 and cost is None: reason = "Cost priority requires known pricing and token usage"
        elif priorities.get("latency",0)>0 and stats["mean_latency_ms"] is None: reason = "Latency priority requires measured latency"
        if reason: excluded.append({**item,"reason":reason})
        else: candidates.append(item)
    scales = {"quality":("mean_score",True),"cost":("mean_cost_per_run",False),
              "latency":("mean_latency_ms",False),"reliability":("success_rate",True)}
    for candidate in candidates:
        weighted = []
        for priority,weight in priorities.items():
            if weight<=0: continue
            key,up = scales[priority]
            values = [c[key] for c in candidates if c[key] is not None]
            value = candidate[key]
            if value is None or not values: continue
            low,high = min(values),max(values)
            score = 1 if high==low else (value-low)/(high-low)
            weighted.append(((score if up or high==low else 1-score)*weight,weight))
        candidate["priority_score"] = sum(v for v,w in weighted)/sum(w for v,w in weighted) if weighted else None
    candidates.sort(key=lambda c: -(c["priority_score"] or 0))
    return {"experiment_id":experiment.id,"category":category,"recommendations":candidates,"excluded":excluded,
            "notice":"Single-experiment matched-case recommendations. Budget is mean measured USD per run; weights use min-max ranking within eligible candidates. Scores are deterministic checks, sample sizes may be small, and no universal winner is claimed."}


def regression_history(db: Session, minimum_samples: int=3) -> dict:
    experiments = db.scalars(select(Experiment).where(Experiment.status.in_(["completed","completed_with_errors"]))
                             .order_by(Experiment.created_at)).all()
    previous = {}
    comparisons_out, alerts = [], []
    for experiment in experiments:
        snapshot = experiment.execution_parameters
        if not snapshot.get("conditions_hash"): continue
        rows = load_runs(db,experiment.id)
        for model in snapshot.get("models",[]):
            model_id = model["id"]
            group = [r for r in rows if r.model_id==model_id]
            config_hash = json.dumps(model,sort_keys=True)
            key = (snapshot["conditions_hash"],config_hash,experiment.repetitions)
            if key in previous:
                baseline,old = previous[key]
                signatures = lambda rr: {(r.case_id,r.repetition,r.prompt_variant) for r in rr}
                expected = run_signature(experiment)
                if (expected and len(group)>=minimum_samples and len(old)>=minimum_samples
                        and signatures(group)==signatures(old)==expected):
                    a,b = model_summary(old),model_summary(group)
                    changes = []
                    if a["mean_score"] is not None and b["mean_score"] is not None and a["mean_score"]-b["mean_score"]>=10:
                        changes.append({"metric":"quality","previous":a["mean_score"],"current":b["mean_score"],"threshold":"10 absolute points"})
                    if a["mean_latency_ms"] and b["mean_latency_ms"] and b["mean_latency_ms"]>a["mean_latency_ms"]*1.25:
                        changes.append({"metric":"latency","previous":a["mean_latency_ms"],"current":b["mean_latency_ms"],"threshold":"25% increase"})
                    if a["success_rate"] is not None and b["success_rate"] is not None and a["success_rate"]-b["success_rate"]>=.1:
                        changes.append({"metric":"reliability","previous":a["success_rate"],"current":b["success_rate"],"threshold":"10 percentage point decline"})
                    if a["total_estimated_cost"] is not None and b["total_estimated_cost"] is not None and a["total_estimated_cost"]>0 and b["total_estimated_cost"]>a["total_estimated_cost"]*1.25:
                        changes.append({"metric":"cost","previous":a["total_estimated_cost"],"current":b["total_estimated_cost"],"threshold":"25% increase"})
                    record = {"model_id":model_id,"model_name":model["name"],"baseline_id":baseline.id,"experiment_id":experiment.id,
                              "baseline_samples":len(old),"current_samples":len(group),"date":experiment.created_at.isoformat(),
                              "previous":a,"current":b,"changes":changes,"conditions_hash":key[0]}
                    comparisons_out.append(record)
                    if changes: alerts.append(record)
            previous[key]=(experiment,group)
    return {"alerts":alerts,"comparisons":comparisons_out,
            "methodology":"Descriptive thresholds only, not statistical significance or causal attribution. Requires identical immutable case/evaluator/request/prompt-variant snapshots, model configuration, repetitions, and complete matched case matrix; at least the requested samples in each window. Provider infrastructure/revisions may still differ."}
