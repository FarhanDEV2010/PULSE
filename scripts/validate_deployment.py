"""Static guardrails for deployment files. Does not build or start containers."""
from pathlib import Path
import re

import yaml

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    compose = yaml.safe_load((ROOT / "docker-compose.yml").read_text(encoding="utf-8"))
    services = compose["services"]
    assert set(services) == {"postgres", "redis", "migrate", "backend", "worker", "frontend"}
    assert services["migrate"]["command"] == ["python", "-m", "alembic", "upgrade", "head"]
    for name in ("backend", "worker"):
        service = services[name]
        env = service["environment"]
        assert env["PULSE_ENVIRONMENT"] == "production"
        assert env["PULSE_JOB_BACKEND"] == "redis"
        assert ":?" in env["PULSE_ENCRYPTION_KEY"] and ":?" in env["PULSE_ADMIN_TOKEN"]
        assert service["depends_on"]["migrate"]["condition"] == "service_completed_successfully"
        assert service["read_only"] is True
        assert "healthcheck" in service
    assert services["frontend"]["ports"] == ["127.0.0.1:${PULSE_HTTP_PORT:-8080}:8080"]
    assert all("ports" not in services[name] for name in ("postgres", "redis", "backend", "worker"))
    for service in services.values():
        if "build" in service:
            assert (ROOT / service["build"]["dockerfile"]).is_file()
        assert "healthcheck" in service or service.get("restart") == "no"
    nginx = (ROOT / "docker/nginx.conf").read_text(encoding="utf-8")
    assert "proxy_pass http://backend:8000;" in nginx
    assert "proxy_pass http://backend:8000/;" not in nginx
    assert "proxy_set_header X-Pulse-Admin-Token $http_x_pulse_admin_token;" in nginx
    assert "access_log off;" in nginx
    assert "try_files $uri $uri/ /index.html;" in nginx
    assert "USER pulse" in (ROOT / "docker/backend.Dockerfile").read_text()
    assert "USER nginx" in (ROOT / "docker/frontend.Dockerfile").read_text()
    ignored = (ROOT / ".dockerignore").read_text()
    assert ".env" in ignored and "**/data" in ignored and "**/.secret_key" in ignored
    example = (ROOT / ".env.example").read_text()
    for secret in ("PULSE_ENCRYPTION_KEY", "PULSE_ADMIN_TOKEN", "POSTGRES_PASSWORD"):
        assert re.search(rf"^{secret}=$", example, re.MULTILINE), "Example must not contain deployable secrets"
    workflow = yaml.safe_load((ROOT / ".github/workflows/ci.yml").read_text())
    assert {"backend", "frontend", "postgres-migrations", "containers"} <= set(workflow["jobs"])
    pages = yaml.safe_load((ROOT / ".github/workflows/pages.yml").read_text())
    # Playwright system packages must not drift with ubuntu-latest rollouts.
    assert workflow["jobs"]["frontend"]["runs-on"] == "ubuntu-24.04"
    for name in ("build", "verify"):
        assert pages["jobs"][name]["runs-on"] == "ubuntu-24.04"
    print("Deployment static checks passed (Compose YAML, secret boundaries, migration ordering, health checks, proxy paths, CI/Pages browser images).")
    print("Not a substitute for docker compose config/build/up on a Docker-enabled host.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
