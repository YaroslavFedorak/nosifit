"""add the weekdays with a bigger calorie share to user profiles

Revision ID: b8e4f2a6d3c5
Revises: a7d3e9f1c2b4
Create Date: 2026-12-03 18:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "b8e4f2a6d3c5"
down_revision = "a7d3e9f1c2b4"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("user_profiles", sa.Column("big_days", sa.String(length=20), nullable=True))


def downgrade():
    op.drop_column("user_profiles", "big_days")
