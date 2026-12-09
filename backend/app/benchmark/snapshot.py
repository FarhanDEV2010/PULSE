import hashlib
import json

from app.database.models import BenchmarkSuite, ModelConfig

EVALUATOR_VERSION = "deterministic-v1"


def build_snapshot(suite: BenchmarkSuite, models: list[ModelConfig], payload) -> dict:
    cases = [{"id": c.id, "name": c.name, "category": c.category, "prompt": c.prompt,
              "expected_answer": c.expected_answer, "evaluation_method": c.evaluation_method,
              "evaluation_criteria": c.evaluation_criteria, "language": c.language}
             for c in sorted(suite.cases, key=lambda c: c.id)]
    model_configs = [{"id": m.id, "provider_id": m.provider_id, "name": m.name,
                      "model_identifier": m.model_identifier, "kind": m.provider.kind,
                      "base_url": m.provider.base_url, "capabilities": m.capabilities,
                      "input_price_per_million": m.input_price_per_million,
                      "output_price_per_million": m.output_price_per_million}
                     for m in models]
    conditions = {"cases": cases, "evaluator_version": EVALUATOR_VERSION,
                  "request_parameters": payload.request_parameters, "stream": payload.stream,
                  "prompt_variations": {str(k): v for k, v in payload.prompt_variations.items()}}
    fingerprint = hashlib.sha256(json.dumps(conditions, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    return {**conditions, "case_count": len(cases), "suite_name": suite.name,
            "models": model_configs, "conditions_hash": fingerprint,
            "reproducibility_limits": "Provider revisions and server-side defaults may change; no seed guarantees deterministic behavior."}
