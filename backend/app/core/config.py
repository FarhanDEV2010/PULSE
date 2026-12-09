from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    app_name: str = "PULSE"
    environment: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./data/pulse.db"
    encryption_key: str | None = None
    data_dir: str = "./data"
    cors_origins: str = "http://localhost:5173"
    request_timeout_seconds: float = Field(default=60, gt=0, le=600)
    max_experiment_runs: int = Field(default=500, ge=1, le=100000)
    redis_url: str = "redis://localhost:6379/0"
    job_backend: Literal["in_process", "redis"] = "in_process"
    rate_limit_per_minute: int = Field(default=120, ge=1)
    admin_token: str | None = None

    model_config = SettingsConfigDict(
        env_file=(str(ROOT.parent / ".env"), str(ROOT / ".env"), ".env"),
        env_prefix="PULSE_", extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production(self):
        self.encryption_key = self.encryption_key or None
        self.admin_token = self.admin_token or None
        if self.environment == "production" and (not self.encryption_key or not self.admin_token):
            raise ValueError("Production requires PULSE_ENCRYPTION_KEY and PULSE_ADMIN_TOKEN")
        if "*" in self.allowed_origins:
            raise ValueError("CORS origins must be explicit; wildcard origins are not supported")
        return self

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
