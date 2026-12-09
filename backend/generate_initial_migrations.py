"""Generate *frozen* initial Alembic migrations from the pre-release ORM schema.

Maintainer utility only, not used at application runtime or in a migration.
"""
from pathlib import Path

from alembic.autogenerate import produce_migrations, render_python_code
from alembic.migration import MigrationContext
from sqlalchemy import MetaData, create_engine

from app.database.session import Base
import app.database.models


def main():
    full = Base.metadata
    initial = MetaData()
    for table in full.sorted_tables:
        if table.name != "arena_sessions":
            table.to_metadata(initial)
    engine = create_engine("sqlite:///:memory:")
    with engine.connect() as connection:
        context = MigrationContext.configure(connection)
        first = produce_migrations(context, initial)
        initial.create_all(connection)
        context = MigrationContext.configure(connection)
        second = produce_migrations(context, full)
    for revision, parent, title, script in [
        ("c35307179f01", None, "initial_schema", first),
        ("8424aef12301", "c35307179f01", "blind_arena", second),
    ]:
        content = f'''"""{title.replace('_',' ').title()}. Immutable schema migration."""
from alembic import op
import sqlalchemy as sa

revision = {revision!r}
down_revision = {parent!r}
branch_labels = None
depends_on = None


def upgrade() -> None:
{render_python_code(script.upgrade_ops)}


def downgrade() -> None:
{render_python_code(script.downgrade_ops)}
'''
        path = Path("migrations/versions") / f"{revision}_{title}.py"
        path.write_text(content, encoding="utf-8")
        print(path)


if __name__ == "__main__":
    main()
