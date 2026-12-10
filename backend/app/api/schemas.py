import math
import uuid
from pydantic import BaseModel, ConfigDict, Field, field_validator
from urllib.parse import urlsplit


class ProviderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: str = Field(pattern="^(openai|deepseek|openai_compatible)$")
    base_url: str = Field(min_length=8, max_length=500)
    api_key: str = Field(min_length=1, max_length=4096, repr=False)

    @field_validator("base_url")
    @classmethod
    def secure_endpoint(cls, value: str) -> str:
        parts = urlsplit(value)
        if parts.scheme not in {"http", "https"} or not parts.hostname:
            raise ValueError("Provider endpoint must use HTTP or HTTPS and include a hostname")
        if parts.username or parts.password or parts.query or parts.fragment:
            raise ValueError("Provider URL must not include credentials, query parameters, or a fragment")
        if any(char.isspace() for char in value):
            raise ValueError("Provider URL cannot contain whitespace")
        return value.rstrip("/")


class ProviderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    kind: str
    base_url: str


class ModelCreate(BaseModel):
    provider_id: int
    name: str = Field(min_length=1, max_length=120)
    model_identifier: str = Field(min_length=1, max_length=200)
    capabilities: dict[str, bool] = Field(default_factory=dict)
    input_price_per_million: float | None = Field(default=None, ge=0)
    output_price_per_million: float | None = Field(default=None, ge=0)


class ModelOut(BaseModel):
    id: int
    provider_id: int
    provider_name: str
    provider_kind: str
    name: str
    model_identifier: str
    capabilities: dict
    input_price_per_million: float | None
    output_price_per_million: float | None
    enabled: bool


class CaseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=100)
    prompt: str = Field(min_length=1, max_length=100000)
    expected_answer: str | None = Field(default=None, max_length=100000)
    evaluation_method: str = Field(default="none", pattern="^(none|exact_match|contains)$")
    evaluation_criteria: str | None = Field(default=None, max_length=100000)
    language: str = Field(default="en", max_length=20)


class SuiteCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=100000)
    is_public: bool = False
    cases: list[CaseCreate] = Field(default_factory=list, max_length=1000)


class CaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    category: str
    prompt: str
    expected_answer: str | None
    evaluation_method: str
    evaluation_criteria: str | None
    language: str


class SuiteOut(BaseModel):
    id: int
    name: str
    description: str
    is_public: bool
    created_at: str
    cases: list[CaseOut]


class ExperimentCreate(BaseModel):
    suite_id: int
    model_ids: list[int] = Field(min_length=1, max_length=50)
    repetitions: int = Field(default=1, ge=1, le=100)
    stream: bool = False
    request_parameters: dict = Field(default_factory=dict)
    prompt_variations: dict[int, list[str]] = Field(default_factory=dict, max_length=1000)

    @field_validator("request_parameters")
    @classmethod
    def safe_parameters(cls, value: dict) -> dict:
        limits = {"temperature": (0, 2), "top_p": (0, 1), "max_tokens": (1, 1000000), "seed": (0, 2147483647)}
        if set(value) - set(limits):
            raise ValueError("Only temperature, top_p, max_tokens, and seed may be configured")
        for key, number in value.items():
            low, high = limits[key]
            if type(number) not in {int, float} or not low <= number <= high:
                raise ValueError(f"Invalid request parameter: {key}")
            if key in {"seed", "max_tokens"} and type(number) is not int:
                raise ValueError(f"{key} must be an integer")
        return value

    @field_validator("prompt_variations")
    @classmethod
    def validate_variations(cls, value: dict[int, list[str]]) -> dict[int, list[str]]:
        if len(value) > 100:
            raise ValueError("At most 100 cases can have prompt variants")
        for variants in value.values():
            if len(variants) > 10 or any(not item or len(item) > 100000 for item in variants):
                raise ValueError("Each prompt variation must be non-empty, at most 100 KB, with at most 10 variants")
        return value


class RunOut(BaseModel):
    id: int
    experiment_id: str
    case_id: int
    case_name: str
    category: str
    model_id: int
    model_name: str
    model_identifier: str
    repetition: int
    prompt_variant: str
    status: str
    response: str | None
    error: str | None
    latency_ms: float | None
    ttft_ms: float | None
    input_tokens: int | None
    output_tokens: int | None
    estimated_cost: float | None
    score: float | None
    score_method: str
    failure_categories: list
    created_at: str


class ExperimentOut(BaseModel):
    id: str
    suite_id: int
    status: str
    repetitions: int
    model_ids: list
    execution_parameters: dict
    created_at: str
    started_at: str | None
    completed_at: str | None
    error: str | None
    runs: list[RunOut] = Field(default_factory=list)


class ComparisonCreate(BaseModel):
    experiment_id: str = Field(min_length=36, max_length=36)
    model_ids: list[int] = Field(min_length=2, max_length=20)


class ArenaCreate(BaseModel):
    experiment_id: str = Field(min_length=36, max_length=36)
    run_id_a: int
    run_id_b: int


class ArenaStart(BaseModel):
    experiment_id: str = Field(min_length=36, max_length=36)


class ArenaVote(BaseModel):
    choice: str = Field(pattern="^(a|b|tie|skip)$")
    confidence: int = Field(ge=1, le=5)


class OptimizerRequest(BaseModel):
    category: str = Field(min_length=1, max_length=100)
    min_quality: float | None = Field(default=None, ge=0, le=100)
    max_cost: float | None = Field(default=None, ge=0)
    priorities: dict[str, float] = Field(default_factory=lambda: {"quality": 1.0})

    @field_validator("priorities")
    @classmethod
    def positive_weights(cls, value: dict[str, float]) -> dict[str, float]:
        permitted = {"quality", "latency", "reliability", "cost"}
        if (not value or set(value) - permitted
                or any(not math.isfinite(weight) or weight < 0 for weight in value.values())
                or not any(weight > 0 for weight in value.values())):
            raise ValueError("Set finite non-negative priorities with at least one positive weight")
        return value


class RegressionRequest(BaseModel):
    minimum_samples: int = Field(default=3, ge=2, le=10000)
