"""Deterministic evaluations with auditable failure evidence; never root-cause assertions."""
import json
import unicodedata
from dataclasses import dataclass


@dataclass
class Evaluation:
    score: float | None
    method: str
    failures: list[dict]
    json_valid: bool | None


def normalize(value: str) -> str:
    return " ".join(unicodedata.normalize("NFC", value).casefold().split())


def evaluate_response(case: dict, response: str) -> Evaluation:
    method = case.get("evaluation_method", "none")
    expected = case.get("expected_answer")
    score = None
    failures = []
    if method in {"exact_match", "contains"} and expected is not None:
        left, right = normalize(response), normalize(expected)
        passed = left == right if method == "exact_match" else right in left
        score = 100.0 if passed else 0.0
        if not passed:
            failures.append({"category": "reference_mismatch", "evidence": f"The response failed the dataset author's {method} reference check after NFC, casefold, and whitespace normalization.", "confidence": "verified_check_failure"})
    else:
        method = "unscored"
    json_valid = None
    if case.get("evaluation_criteria") == "json" or case.get("category", "").casefold() in {"json", "structured_output"}:
        try:
            json.loads(response, parse_constant=lambda value: (_ for _ in ()).throw(ValueError(value)))
            json_valid = True
        except (ValueError, TypeError):
            json_valid = False
            failures.append({"category": "invalid_structured_output", "evidence": "The entire response is not a valid JSON value (no markdown fence stripping).", "confidence": "verified_check_failure"})
    return Evaluation(score, method, failures, json_valid)
