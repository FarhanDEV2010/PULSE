import os
import tempfile

# Must be set before importing application singletons. Never touch a developer's DB or key file.
os.environ["PULSE_ENVIRONMENT"] = "test"
os.environ["PULSE_DATA_DIR"] = tempfile.mkdtemp(prefix="pulse-test-key-")
os.environ["PULSE_DATABASE_URL"] = "sqlite:///:memory:"
os.environ["PULSE_ADMIN_TOKEN"] = ""
os.environ["PULSE_RATE_LIMIT_PER_MINUTE"] = "100000"
os.environ["PULSE_JOB_BACKEND"] = "in_process"

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

os.environ["PULSE_ENCRYPTION_KEY"] = Fernet.generate_key().decode()

from app import main
from app.core.config import settings
from app.database import session
from app.database.models import Base
from app.services import experiments


@pytest.fixture(autouse=True)
def no_paid_requests(monkeypatch):
    original = httpx.AsyncClient
    def blocked(_request):
        raise AssertionError("Tests must mock provider requests; live HTTP is forbidden")
    def factory(*args, **kwargs):
        kwargs.setdefault("transport", httpx.MockTransport(blocked))
        return original(*args, **kwargs)
    monkeypatch.setattr(httpx, "AsyncClient", factory)


@pytest.fixture
def db_factory(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False})
    @event.listens_for(engine, "connect")
    def enable_fk(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")
    factory = sessionmaker(engine, expire_on_commit=False, autoflush=False)
    Base.metadata.create_all(engine)
    monkeypatch.setattr(session, "engine", engine)
    monkeypatch.setattr(session, "SessionLocal", factory)
    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setattr(experiments, "SessionLocal", factory)
    def override():
        with factory() as db:
            yield db
    main.app.dependency_overrides[session.get_db] = override
    yield factory
    main.app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture
def client(db_factory):
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture
def configured(client):
    provider = client.post("/api/v1/providers", json={"name":"Test transport", "kind":"openai_compatible",
        "base_url":"https://provider.invalid/custom/v7", "api_key":"secret-fixture-not-real"})
    assert provider.status_code == 201, provider.text
    models = []
    for identifier in ("fixture-a", "fixture-b"):
        model = client.post("/api/v1/models", json={"provider_id":provider.json()["id"],
            "name":identifier, "model_identifier":identifier, "input_price_per_million":2,
            "output_price_per_million":4})
        assert model.status_code == 201, model.text
        models.append(model.json())
    suite = client.post("/api/v1/benchmarks", json={"name":"Authored test suite", "cases":[{
        "name":"Persian fact", "category":"persian_comprehension", "language":"fa",
        "prompt":"فقط بنویس: شیراز", "expected_answer":"شیراز", "evaluation_method":"exact_match"}]})
    assert suite.status_code == 201, suite.text
    return {"provider":provider.json(), "models":models, "suite":suite.json()}


@pytest.fixture
def mock_generation(monkeypatch):
    from app.providers.base import ProviderAdapter
    async def generate(self, prompt, parameters=None):
        return {"text":"شیراز", "input_tokens":10, "output_tokens":3,
                "provider_metadata":{"reported_model":self.model}}
    monkeypatch.setattr(ProviderAdapter, "generate", generate)
    return generate
