"""Allow descriptive failure evidence labels on PostgreSQL.

SQLite does not enforce VARCHAR length; PostgreSQL does. Existing data is preserved.
"""
from alembic import op
import sqlalchemy as sa

revision = "b62d86c4e902"
down_revision = "8424aef12301"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("failure_classifications") as batch:
        batch.alter_column("confidence", existing_type=sa.String(20), type_=sa.String(40), existing_nullable=False)


def downgrade() -> None:
    # Explicitly shorten descriptive labels so PostgreSQL can restore the former
    # column width. Full evidence text and failure categories remain unchanged.
    op.execute(sa.text("UPDATE failure_classifications SET confidence = substr(confidence, 1, 20) WHERE length(confidence) > 20"))
    with op.batch_alter_table("failure_classifications") as batch:
        batch.alter_column("confidence", existing_type=sa.String(40), type_=sa.String(20), existing_nullable=False)
