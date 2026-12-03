"""add the onboarding's step goal and sports to user profiles

Revision ID: e3b7c9d1f5a2
Revises: d8f2a6c1e4b7
Create Date: 2026-12-03 12:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "e3b7c9d1f5a2"
down_revision = "d8f2a6c1e4b7"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("user_profiles", sa.Column("steps_goal", sa.Integer(), nullable=True))
    op.add_column("user_profiles", sa.Column("sports", sa.String(length=255), nullable=True))


def downgrade():
    op.drop_column("user_profiles", "sports")
    op.drop_column("user_profiles", "steps_goal")
