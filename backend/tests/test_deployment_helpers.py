"""Safety regressions for local deployment helpers; only disposable data is used."""
import hashlib
import importlib.util
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest
from cryptography.fernet import Fernet
from sqlalchemy import create_engine

from app.database.models import Base

ROOT = Path(__file__).resolve().parents[2]


def load_script(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


adoption = load_script("adopt_sqlite")
setup = load_script("setup_env")


def legacy_database(tmp_path, revision="8424aef12301"):
    source = tmp_path / "legacy.db"
    adoption.alembic(source, tmp_path, "upgrade", revision)
    with closing(sqlite3.connect(source)) as db:
        db.execute("DELETE FROM alembic_version")
        db.execute("INSERT INTO providers VALUES (1, 'Preserved provider', 'openai_compatible', 'https://test.invalid/v1', 'encrypted-fixture', '2025-01-01 00:00:00')")
        db.execute("INSERT INTO benchmark_suites VALUES (1, 'Preserved suite', 'سلام', 0, '2025-01-01 00:00:00')")
        db.execute("INSERT INTO benchmark_cases VALUES (1, 1, 'Fixture', 'test', 'Prompt', NULL, 'none', NULL, 'en')")
        db.execute("INSERT INTO models VALUES (1, 1, 'Fixture', 'fixture', '{}', NULL, NULL, 1, '2025-01-01 00:00:00')")
        db.execute("INSERT INTO experiments VALUES ('fixture', 1, 'completed_with_errors', 1, '[1]', '{}', '2025-01-01 00:00:00', NULL, NULL, NULL)")
        db.execute("INSERT INTO experiment_runs (id, experiment_id, case_id, model_id, repetition, prompt_variant, status, score_method, failure_categories, response_metadata, created_at) VALUES (1, 'fixture', 1, 1, 1, 'original', 'error', 'unscored', '[\"timeout\"]', '{}', '2025-01-01 00:00:00')")
        db.execute("INSERT INTO failure_classifications VALUES (1, 1, 'timeout', 'Fixture evidence', 'observed_transport_failure', '2025-01-01 00:00:00')")
        db.commit()
    return source


@pytest.mark.parametrize("revision", ["c35307179f01", "8424aef12301"])
def test_adoption_recognizes_legacy_schema_and_preserves_nonempty_source(tmp_path, revision):
    source = legacy_database(tmp_path, revision)
    before = hashlib.sha256(source.read_bytes()).digest()
    output = tmp_path / "adopted.db"
    assert adoption.adopt(source, output) == revision
    assert hashlib.sha256(source.read_bytes()).digest() == before
    with closing(sqlite3.connect(output)) as db:
        assert db.execute("SELECT encrypted_api_key FROM providers").fetchone() == ("encrypted-fixture",)
        assert db.execute("SELECT description FROM benchmark_suites").fetchone() == ("سلام",)
        assert db.execute("SELECT confidence FROM failure_classifications").fetchone() == ("observed_transport_failure",)
        assert db.execute("SELECT version_num FROM alembic_version").fetchone() == (adoption.REVISIONS[-1],)


def test_adoption_handles_create_all_without_version_table(tmp_path):
    source = tmp_path / "auto-created.db"
    engine = create_engine(f"sqlite:///{source.as_posix()}")
    Base.metadata.create_all(engine)
    engine.dispose()
    assert adoption.adopt(source, tmp_path / "adopted.db") == adoption.REVISIONS[-1]


def test_adoption_refuses_unknown_schema_and_never_overwrites(tmp_path):
    source = tmp_path / "unknown.db"
    with closing(sqlite3.connect(source)) as db:
        db.execute("CREATE TABLE custom_data(id INTEGER PRIMARY KEY)")
    output = tmp_path / "adopted.db"
    with pytest.raises(ValueError, match="does not exactly match"):
        adoption.adopt(source, output)
    assert not output.exists()
    output.write_bytes(b"do-not-overwrite")
    with pytest.raises(ValueError, match="refusing to overwrite"):
        adoption.adopt(source, output)
    assert output.read_bytes() == b"do-not-overwrite"
    with pytest.raises(ValueError, match="refusing to overwrite"):
        adoption.adopt(source, source)


def test_adoption_refuses_revision_schema_disagreement(tmp_path):
    source = legacy_database(tmp_path)
    with closing(sqlite3.connect(source)) as db:
        db.execute("INSERT INTO alembic_version VALUES (?)", (adoption.REVISIONS[-1],))
        db.commit()
    with pytest.raises(ValueError, match="revision does not match"):
        adoption.adopt(source, tmp_path / "adopted.db")


def test_schema_signature_catches_unreflected_sql_and_custom_triggers(tmp_path):
    left, right = tmp_path / "left.db", tmp_path / "right.db"
    with closing(sqlite3.connect(left)) as a, closing(sqlite3.connect(right)) as b:
        a.execute('CREATE TABLE evidence (id INTEGER PRIMARY KEY, output TEXT)')
        b.execute('CREATE TABLE evidence (id INTEGER PRIMARY KEY, output TEXT COLLATE NOCASE)')
        assert list(a.execute('PRAGMA table_info(evidence)')) == list(b.execute('PRAGMA table_info(evidence)'))
        assert adoption.signature(a) != adoption.signature(b)
        a.execute('CREATE TRIGGER custom_trigger AFTER INSERT ON evidence BEGIN SELECT 1; END')
        with pytest.raises(ValueError, match="Views/triggers"):
            adoption.signature(a)


def test_setup_preserves_existing_key_and_refuses_env_overwrite(tmp_path, monkeypatch, capsys):
    monkeypatch.delenv("PULSE_ENCRYPTION_KEY", raising=False)
    monkeypatch.setattr(setup, "ROOT", tmp_path)
    (tmp_path / ".env.example").write_text((ROOT / ".env.example").read_text())
    directory = tmp_path / "backend/data"
    directory.mkdir(parents=True)
    key = Fernet.generate_key().decode()
    (directory / ".secret_key").write_text(key)
    monkeypatch.setattr("sys.argv", ["setup_env.py"])
    assert setup.main() == 0
    env = (tmp_path / ".env").read_text()
    assert f"PULSE_ENCRYPTION_KEY={key}" in env
    values = dict(line.split("=", 1) for line in env.splitlines() if line and not line.startswith("#"))
    assert len(values["PULSE_ADMIN_TOKEN"]) == 64
    assert len(values["POSTGRES_PASSWORD"]) == 64
    output = capsys.readouterr()
    assert all(value not in output.out + output.err for value in (key, values["PULSE_ADMIN_TOKEN"], values["POSTGRES_PASSWORD"]))
    with pytest.raises(SystemExit):
        setup.main()
    assert (tmp_path / ".env").read_text() == env
    assert (directory / ".secret_key").read_text() == key


def test_setup_refuses_ambiguous_or_invalid_keys(tmp_path, monkeypatch):
    monkeypatch.delenv("PULSE_ENCRYPTION_KEY", raising=False)
    monkeypatch.setattr(setup, "ROOT", tmp_path)
    for directory in (tmp_path / "backend/data", tmp_path / "data"):
        directory.mkdir(parents=True)
        (directory / ".secret_key").write_bytes(Fernet.generate_key())
    with pytest.raises(ValueError, match="Multiple existing encryption keys"):
        setup.encryption_key()
    chosen = tmp_path / "data/.secret_key"
    assert setup.encryption_key(chosen) == chosen.read_text()
    chosen.write_text("invalid-key")
    with pytest.raises(ValueError):
        setup.encryption_key(chosen)


def test_setup_preserves_environment_key(tmp_path, monkeypatch):
    monkeypatch.setattr(setup, "ROOT", tmp_path)
    key = Fernet.generate_key().decode()
    monkeypatch.setenv("PULSE_ENCRYPTION_KEY", key)
    assert setup.encryption_key() == key
