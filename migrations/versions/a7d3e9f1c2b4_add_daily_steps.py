"""add daily steps

Revision ID: a7d3e9f1c2b4
Revises: f4c8a2d6e1b3
Create Date: 2026-12-03 20:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "a7d3e9f1c2b4"
down_revision = "f4c8a2d6e1b3"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "daily_steps",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("steps", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "date", name="uq_daily_steps_user_date"),
    )


def downgrade():
    op.drop_table("daily_steps")
