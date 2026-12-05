"""add telegram identity language

Revision ID: c7e2a9f4b1d3
Revises: d4b8f1c6a2e7
Create Date: 2026-12-04 16:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "c7e2a9f4b1d3"
down_revision = "d4b8f1c6a2e7"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("telegram_identities", sa.Column("language", sa.String(length=5), nullable=True))


def downgrade():
    op.drop_column("telegram_identities", "language")
