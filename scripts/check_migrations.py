"""Verify versioned migrations on a disposable database, never the developer DB.

Default: temporary SQLite. --database-url-env NAME: use an explicitly supplied
DISPOSABLE PostgreSQL database. This performs downgrade base (destructive).
"""
import argparse
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def run(command: list[str], env: dict[str, str]) -> None:
    subprocess.run([sys.executable, "-m", "alembic", *command], cwd=ROOT / "backend", env=env, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url-env", help="Environment variable naming a DISPOSABLE database URL")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="pulse-migration-") as temporary:
        env = os.environ.copy()
        env.update(PULSE_ENVIRONMENT="test", PULSE_ADMIN_TOKEN="", PULSE_DATA_DIR=temporary)
        if args.database_url_env:
            url = os.environ.get(args.database_url_env)
            if not url:
                parser.error(f"Environment variable {args.database_url_env} is not set")
        else:
            url = f"sqlite:///{(Path(temporary) / 'migrations.db').as_posix()}"
        env["PULSE_DATABASE_URL"] = url
        for command in (["upgrade", "head"], ["current"], ["check"], ["downgrade", "base"], ["upgrade", "head"], ["check"]):
            run(list(command), env)
        env["PULSE_JOB_BACKEND"] = "in_process"
        # Standalone production-mode startup against the migrated schema, with no
        # automatic create_all; provider transport is mocked, not a paid API call.
        env["PULSE_ENVIRONMENT"] = "production"
        from cryptography.fernet import Fernet
        env["PULSE_ENCRYPTION_KEY"] = Fernet.generate_key().decode()
        env["PULSE_ADMIN_TOKEN"] = "migration-smoke-only-not-a-deployed-secret"
        smoke = r'''
from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings
from app.providers.base import ProviderAdapter, ProviderError
async def fail(self, prompt, parameters=None):
    raise ProviderError("Provider request timed out", category="timeout")
ProviderAdapter.generate = fail
with TestClient(app) as c:
    assert c.get("/health").status_code == 200
    assert c.get("/api/v1/overview").status_code == 401
    c.headers["X-Pulse-Admin-Token"] = settings.admin_token
    p = c.post("/api/v1/providers", json={"name":"Smoke", "kind":"openai_compatible", "base_url":"https://test.invalid/v1", "api_key":"not-a-real-key"})
    assert p.status_code == 201, p.text
    m = c.post("/api/v1/models", json={"provider_id":p.json()["id"], "name":"Smoke", "model_identifier":"smoke-fixture"})
    assert m.status_code == 201, m.text
    s = c.post("/api/v1/benchmarks", json={"name":"Smoke", "cases":[{"name":"Smoke", "category":"reliability", "prompt":"test"}]})
    assert s.status_code == 201, s.text
    e = c.post("/api/v1/experiments", json={"suite_id":s.json()["id"], "model_ids":[m.json()["id"]]})
    assert e.status_code == 202, e.text
    result = c.get("/api/v1/experiments/"+e.json()["id"])
    assert result.status_code == 200, result.text
    result = result.json()
    assert result["status"] == "completed_with_errors", result
    evidence = c.get("/api/v1/runs/"+str(result["runs"][0]["id"])+"/autopsy").json()
    assert evidence["supporting_evidence"][0]["category"] == "timeout", evidence
print("Production-mode migrated DB, token gate, persisted failure evidence: passed")
'''
        subprocess.run([sys.executable, "-c", smoke], cwd=ROOT / "backend", env=env, check=True)
    print("Migration round trip, metadata parity, and production startup smoke: passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
