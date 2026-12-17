"""Shared organization profile and optimistic project locking."""
from alembic import op
import sqlalchemy as sa

revision = "004_projects"
down_revision = "003_access"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("version", sa.Integer(), nullable=False, server_default="1"))
    op.add_column("organizations", sa.Column("onboarding", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("organizations", "onboarding")
    op.drop_column("projects", "version")
