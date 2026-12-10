import random
from collections import defaultdict
from itertools import combinations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.models import ExperimentRun
from app.intelligence.observable import load_runs


def create_arena_session(db: Session, experiment_id: str, run_a_id: int, run_b_id: int):
    rows = load_runs(db, experiment_id)
    found = {row.id: row for row in rows}
    if run_a_id not in found or run_b_id not in found or run_a_id == run_b_id:
        raise ValueError("Select two distinct runs from the same experiment")
    left, right = found[run_a_id], found[run_b_id]
    if (left.case_id != right.case_id or left.prompt_variant != right.prompt_variant
            or left.repetition != right.repetition or left.status != "success" or right.status != "success"
            or not left.response or not right.response):
        raise ValueError("Arena candidates must have successful responses to the same case, variant, and repetition")
    if left.model_id == right.model_id:
        raise ValueError("Arena candidates must come from different model configurations")
    from app.database.models import ArenaSession
    order = [run_a_id, run_b_id]
    random.SystemRandom().shuffle(order)
    session = ArenaSession(experiment_id=experiment_id, run_a_id=run_a_id, run_b_id=run_b_id,
                           presentation_order={"A": order[0], "B": order[1]})
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def start_blind_session(db: Session, experiment_id: str):
    """Choose a matched pair on the server, without loading identities in the client."""
    groups = defaultdict(list)
    for row in load_runs(db, experiment_id):
        if row.status == "success" and row.response:
            groups[(row.case_id, row.prompt_variant, row.repetition)].append(row)
    pairs = [(a.id, b.id) for group in groups.values() for a, b in combinations(group, 2)
             if a.model_id != b.model_id]
    if not pairs:
        raise ValueError("No matched successful response pair is available in this experiment")
    a, b = random.SystemRandom().choice(pairs)
    return create_arena_session(db, experiment_id, a, b)


def list_arena_sessions(db: Session, experiment_id: str) -> list[dict]:
    from app.database.models import ArenaSession
    rows = db.scalars(select(ArenaSession).where(ArenaSession.experiment_id == experiment_id)
                      .order_by(ArenaSession.created_at.desc()).limit(100)).all()
    return [{"id": row.id, "voted": row.voted_at is not None,
             "choice": row.choice, "created_at": row.created_at.isoformat()} for row in rows]


def arena_payload(db: Session, session) -> dict:
    order = session.presentation_order
    rows = {row.id: row for row in load_runs(db, session.experiment_id)}
    if not all(run_id in rows for run_id in order.values()):
        raise ValueError("Arena responses are no longer available")
    left, right = rows[order["A"]], rows[order["B"]]
    snapshot = left.response_metadata.get("case_snapshot", {})
    payload = {"id": session.id, "choice": session.choice, "confidence": session.confidence,
               "voted": session.voted_at is not None,
               "case": {"category": snapshot.get("category", left.benchmark_case.category),
                        "prompt": snapshot.get("prompt", left.benchmark_case.prompt),
                        "expected_answer": snapshot.get("expected_answer", left.benchmark_case.expected_answer)},
               "A": {"response": left.response}, "B": {"response": right.response},
               "methodology": "Randomized response display order; model identities withheld until vote. Response content can still leak identity."}
    if session.voted_at:
        def identity(row):
            snapshot = row.response_metadata.get("model_snapshot", {})
            return {"model_name": snapshot.get("name", row.model.name),
                    "model_identifier": snapshot.get("model_identifier", row.model.model_identifier)}
        payload["reveal"] = {"A": identity(left), "B": identity(right)}
    return payload


def arena_statistics(db: Session, experiment_id: str) -> dict:
    from app.database.models import ArenaSession
    sessions = db.scalars(select(ArenaSession).where(ArenaSession.experiment_id == experiment_id)).all()
    voted = [session for session in sessions if session.voted_at and session.choice]
    votes = {choice: sum(session.choice == choice for session in voted) for choice in ("a", "b", "tie", "skip")}
    pairwise = defaultdict(lambda: {"a_wins": 0, "b_wins": 0, "ties": 0, "votes": 0})
    for session in voted:
        if session.choice not in {"a", "b", "tie"}:
            continue
        pair = tuple(sorted((session.run_a_id, session.run_b_id)))
        stats = pairwise[pair]
        stats["votes"] += 1
        if session.choice == "tie":
            stats["ties"] += 1
        else:
            selected = session.presentation_order[session.choice.upper()]
            stats["a_wins" if selected == pair[0] else "b_wins"] += 1
    return {"experiment_id": experiment_id, "total_sessions": len(sessions), "votes": votes,
            "pairwise_run_preferences": [{"run_ids": list(pair), **stats} for pair, stats in pairwise.items()],
            "confidence_mean": (sum(s.confidence for s in voted if s.confidence) /
                                len([s for s in voted if s.confidence])) if any(s.confidence for s in voted) else None,
            "limitations": "Preference results apply only to participating evaluators and these anonymous responses; no population generalization is implied."}
