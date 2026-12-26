"""remember named saves, so that a repeated one is not stored twice

A new table only; no existing row is read or changed. A client names a save
of food, water, a sport session, a plan or a copied day with a key it made up.
When the answer is lost it sends the save again under the same key, and the
unique constraint makes the server answer from the first one.

Revision ID: c3f7a1e5d9b2
Revises: a6e1c9f3b7d4
Create Date: 2026-12-26 10:00:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "c3f7a1e5d9b2"
down_revision = "a6e1c9f3b7d4"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "saved_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("action", sa.String(length=20), nullable=False),
        sa.Column("client_key", sa.String(length=64), nullable=False),
        sa.Column("result", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "action", "client_key", name="uq_saved_requests_user_action_key"),
    )


def downgrade():
    op.drop_table("saved_requests")
