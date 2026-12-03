"""add sport activities

Revision ID: f4c8a2d6e1b3
Revises: e3b7c9d1f5a2
Create Date: 2026-12-03 18:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "f4c8a2d6e1b3"
down_revision = "e3b7c9d1f5a2"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "sport_activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sport", sa.String(length=20), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("duration_min", sa.Integer(), nullable=False),
        sa.Column("distance_km", sa.Numeric(6, 2), nullable=True),
        sa.Column("note", sa.String(length=200), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_sport_activities_user_date", "sport_activities", ["user_id", "date"])


def downgrade():
    op.drop_index("ix_sport_activities_user_date", table_name="sport_activities")
    op.drop_table("sport_activities")
