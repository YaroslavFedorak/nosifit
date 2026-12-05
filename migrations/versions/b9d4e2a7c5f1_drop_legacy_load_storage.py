"""drop the legacy training load storage

training_sessions.internal_load, te_performance_state (strength tests and the
cumulative training_load) and te_fatigue_state with users.fatigue_state_id
belonged to the old load engine; since 0.11.2 nothing writes or reads them.
The downgrade recreates them empty: the dropped values cannot come back.

Revision ID: b9d4e2a7c5f1
Revises: c7e2a9f4b1d3
Create Date: 2026-12-05 18:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "b9d4e2a7c5f1"
down_revision = "c7e2a9f4b1d3"
branch_labels = None
depends_on = None


def upgrade():
    op.drop_column("training_sessions", "internal_load")
    # Dropping the column drops its foreign key to te_fatigue_state too.
    op.drop_column("users", "fatigue_state_id")
    op.drop_table("te_fatigue_state")
    op.drop_table("te_performance_state")


def downgrade():
    op.create_table(
        "te_performance_state",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("pushups", sa.Integer(), nullable=True),
        sa.Column("squats", sa.Integer(), nullable=True),
        sa.Column("situps", sa.Integer(), nullable=True),
        sa.Column("plank_sec", sa.Integer(), nullable=True),
        sa.Column("weight", sa.Float(), nullable=True),
        sa.Column("training_load", sa.Float(), nullable=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "te_fatigue_state",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("sleep", sa.Float(), nullable=True),
        sa.Column("stress", sa.Integer(), nullable=True),
        sa.Column("soreness", sa.Integer(), nullable=True),
        sa.Column("hydration", sa.Float(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.add_column(
        "users",
        sa.Column("fatigue_state_id", sa.Integer(), sa.ForeignKey("te_fatigue_state.id"), nullable=True),
    )
    op.add_column("training_sessions", sa.Column("internal_load", sa.Float(), nullable=True))
