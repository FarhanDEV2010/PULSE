"""Adopt a known unversioned SQLite schema into a NEW migrated database copy.

The source is opened read-only and is never stamped, upgraded, or replaced.
Stop API/worker first. Preserve the original database AND its encryption key.
Unknown schemas, revision mismatches, existing output files, or changed rows fail
closed. No provider credential or prompt/response contents are printed.
"""
import argparse
import hashlib
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Only these frozen, reviewed schema revisions may be recognized for adoption.
REVISIONS = ("c35307179f01", "8424aef12301", "b62d86c4e902")


def quote(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def user_tables(db: sqlite3.Connection) -> list[str]:
    return sorted(row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != 'alembic_version'"))


def canonical_table_ddl(sql: str) -> tuple:
    """Ignore formatting/constraint order, not unreflected SQL clauses.

    PRAGMAs miss e.g. column collations, ON CONFLICT and DEFERRABLE clauses.
    Compare their DDL as well; normalize only ordinary quoted identifiers.
    """
    tokens = re.findall(r'''"(?:[^"]|"")*"|'(?:[^']|'')*'|`[^`]*`|\[[^\]]*\]|\w+|[^\s]''', sql)
    normalized = []
    for token in tokens:
        if re.fullmatch(r'"[A-Za-z_][A-Za-z_0-9]*"', token):
            token = token[1:-1]
        normalized.append(token if token.startswith("'") else token.casefold())
    start = normalized.index("(")
    clauses, clause, depth = [], [], 0
    for end in range(start + 1, len(normalized)):
        token = normalized[end]
        if token == ")" and depth == 0:
            clauses.append(tuple(clause))
            break
        if token == "," and depth == 0:
            clauses.append(tuple(clause))
            clause = []
        else:
            clause.append(token)
            depth += (token == "(") - (token == ")")
    else:
        raise ValueError("Unrecognized table DDL; manual review required")
    return tuple(normalized[:start]), tuple(sorted(clauses)), tuple(normalized[end + 1:])


def signature(db: sqlite3.Connection) -> dict:
    if db.execute("SELECT 1 FROM sqlite_master WHERE type IN ('view', 'trigger') LIMIT 1").fetchone():
        raise ValueError("Views/triggers are not supported by this adoption helper; request a manual schema review")
    # Inspect only the staged/reference copy, never open the source via SQLAlchemy.
    from sqlalchemy import create_engine, inspect
    from sqlalchemy.engine import URL
    from sqlalchemy.pool import NullPool
    engine = create_engine(URL.create("sqlite", database=db.execute('PRAGMA database_list').fetchone()[2]), poolclass=NullPool)
    result = {}
    try:
        inspector = inspect(engine)
        for table in user_tables(db):
            name = quote(table)
            columns = [list(row[1:]) for row in db.execute(f"PRAGMA table_xinfo({name})")]
            indexes = []
            for _, index, unique, origin, partial in db.execute(f"PRAGMA index_list({name})"):
                details = list(db.execute(f"PRAGMA index_xinfo({quote(index)})"))
                if partial or any(row[1] == -2 for row in details):
                    raise ValueError("Partial/expression indexes require a manual schema review")
                indexes.append([index if origin == "c" else origin, unique,
                                [list(row[1:]) for row in details]])
            foreign_keys = sorted([list(row[1:]) for row in db.execute(f"PRAGMA foreign_key_list({name})")], key=repr)
            sql = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()[0]
            result[table] = {"columns": columns, "indexes": sorted(indexes, key=repr),
                             "foreign_keys": foreign_keys, "checks": inspector.get_check_constraints(table),
                             "ddl": canonical_table_ddl(sql),
                             "without_rowid": "WITHOUT ROWID" in sql.upper(),
                             "autoincrement": "AUTOINCREMENT" in sql.upper(),
                             "strict": sql.rstrip().upper().endswith("STRICT")}
        return result
    finally:
        engine.dispose()


def content(db: sqlite3.Connection) -> dict:
    result = {}
    for table in user_tables(db):
        primary = sorted((row[5], row[1]) for row in db.execute(f"PRAGMA table_info({quote(table)})") if row[5])
        if not primary:
            raise ValueError("All recognized tables must have a primary key")
        order = ','.join(quote(column) for _, column in primary)
        digest, count = hashlib.sha256(), 0
        for row in db.execute(f"SELECT * FROM {quote(table)} ORDER BY {order}"):
            digest.update(repr(tuple(row)).encode("utf-8"))
            digest.update(b"\n")
            count += 1
        result[table] = (count, digest.hexdigest())
    return result


def verify_integrity(db: sqlite3.Connection) -> None:
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("SQLite integrity check failed; preserve source and seek a manual repair")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Foreign-key violations found; preserve source and seek a manual repair")


def alembic(path: Path, temporary: Path, *command: str) -> None:
    env = os.environ.copy()
    env.update(PULSE_ENVIRONMENT="test", PULSE_ADMIN_TOKEN="", PULSE_ENCRYPTION_KEY="",
               PULSE_DATABASE_URL=f"sqlite:///{path.as_posix()}", PULSE_DATA_DIR=str(temporary),
               PULSE_CORS_ORIGINS="http://localhost:5173")
    result = subprocess.run([sys.executable, "-m", "alembic", *command], cwd=ROOT / "backend",
                            env=env, capture_output=True, text=True)
    if result.returncode:
        # Do not echo SQL parameters or arbitrary record contents from driver errors.
        raise ValueError(f"Alembic {' '.join(command)} failed on a disposable copy; no source was modified")


def adopt(source: Path, output: Path) -> str:
    source, output = source.resolve(strict=True), output.resolve()
    if source == output or output.exists():
        raise ValueError("Output must be a NEW file, distinct from the source; refusing to overwrite")
    with tempfile.TemporaryDirectory(prefix="pulse-adopt-") as directory:
        temporary = Path(directory)
        staged = temporary / "adopted.db"
        with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as original:
            with closing(sqlite3.connect(staged)) as db:
                original.backup(db)
        with closing(sqlite3.connect(staged)) as db:
            verify_integrity(db)
            actual = signature(db)
            original_content = content(db)
            has_version = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='alembic_version'").fetchone()
            versions = [row[0] for row in db.execute("SELECT version_num FROM alembic_version")] if has_version else []
        recognized, head_schema = None, None
        for revision in REVISIONS:
            reference = temporary / f"reference-{revision}.db"
            alembic(reference, temporary, "upgrade", revision)
            with closing(sqlite3.connect(reference)) as db:
                expected = signature(db)
            if actual == expected:
                recognized = revision
            head_schema = expected
        if recognized is None:
            raise ValueError("Schema does not exactly match a reviewed migration revision; no stamp or output was created")
        # A later migration may add empty tables (e.g. arena_sessions). Existing
        # tables must keep every row byte-equivalent; newly added ones must be empty.
        for table in set(head_schema) - set(original_content):
            original_content[table] = (0, hashlib.sha256().hexdigest())
        if versions and versions != [recognized]:
            raise ValueError("Recorded revision does not match the schema; manual review required")
        if not versions:
            # Stamping is allowed ONLY after exact known schema recognition, on the staged copy.
            alembic(staged, temporary, "stamp", recognized)
        alembic(staged, temporary, "upgrade", "head")
        alembic(staged, temporary, "check")
        with closing(sqlite3.connect(staged)) as db:
            verify_integrity(db)
            if signature(db) != head_schema or content(db) != original_content:
                raise ValueError("Post-upgrade schema/data verification failed; no output was created")
            if db.execute("SELECT version_num FROM alembic_version").fetchall() != [(REVISIONS[-1],)]:
                raise ValueError("Head revision was not persisted; no output was created")
            fd = os.open(output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            os.close(fd)
            with closing(sqlite3.connect(output)) as destination:
                db.backup(destination)
                verify_integrity(destination)
                if content(destination) != original_content:
                    raise ValueError("Output data verification failed; keep using the untouched source")
    return recognized


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Existing SQLite file, opened read-only")
    parser.add_argument("--output", type=Path, required=True, help="New adopted file; never overwrites any file")
    args = parser.parse_args(argv)
    try:
        revision = adopt(args.source, args.output)
    except (ValueError, OSError, sqlite3.Error) as exc:
        print(f"Adoption refused: {exc}", file=sys.stderr)
        return 1
    print(f"Recognized schema {revision}; verified new migrated copy: {args.output}")
    print("Source unchanged. Preserve its encryption key; test the copy before changing PULSE_DATABASE_URL.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
