"""let the client name a new workout, so that a repeated save is recognised

One nullable column on training_sessions; no existing row is read or changed.
A client that saves a new workout sends a key it made up. When the answer is
lost it sends the workout again under the same key, and the partial unique
index makes that an update instead of a second session.

Revision ID: a6e1c9f3b7d4
Revises: b9d4e2a7c5f1
Create Date: 2026-12-24 20:30:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "a6e1c9f3b7d4"
down_revision = "b9d4e2a7c5f1"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("training_sessions", sa.Column("client_key", sa.String(length=64), nullable=True))
    op.create_index(
        "uq_training_sessions_client_key",
        "training_sessions",
        ["user_id", "client_key"],
        unique=True,
        postgresql_where=sa.text("client_key IS NOT NULL"),
    )


def downgrade():
    op.drop_index("uq_training_sessions_client_key", table_name="training_sessions")
    op.drop_column("training_sessions", "client_key")
