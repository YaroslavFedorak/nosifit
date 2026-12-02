"""add user submissions of barcode products for the shared catalog

Revision ID: d8f2a6c1e4b7
Revises: c5e1a7d3b9f2
Create Date: 2026-12-02 12:00:00.000000

A user may suggest their own barcode product for everyone. The values are
stored as a snapshot; the owner reviews them and an approved one is copied
into the catalog. Submissions go away with their author (ON DELETE CASCADE).
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "d8f2a6c1e4b7"
down_revision = "c5e1a7d3b9f2"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "nutrition_product_submissions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=True),
        sa.Column("barcode", sa.String(length=14), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("brand", sa.String(length=120), nullable=True),
        sa.Column("locale", sa.String(length=10), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("kcal_per_100g", sa.Float(), nullable=False),
        sa.Column("protein_per_100g", sa.Float(), nullable=False),
        sa.Column("fat_per_100g", sa.Float(), nullable=False),
        sa.Column("carbs_per_100g", sa.Float(), nullable=False),
        sa.Column("fiber_per_100g", sa.Float(), nullable=True),
        sa.Column("sugar_per_100g", sa.Float(), nullable=True),
        sa.Column("saturated_fat_per_100g", sa.Float(), nullable=True),
        sa.Column("salt_per_100g", sa.Float(), nullable=True),
        sa.Column("liquid_ml_per_100g", sa.Float(), nullable=False),
        sa.Column("default_unit", sa.String(length=8), nullable=False),
        sa.Column("grams_per_unit", sa.Float(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("flags", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("reject_reason", sa.String(length=200), nullable=True),
        sa.Column("reviewed_by_user_id", sa.Integer(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(), nullable=True),
        sa.Column("catalog_product_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected', 'superseded')",
            name="ck_nutrition_product_submissions_status",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["product_id"], ["nutrition_products.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["reviewed_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["catalog_product_id"], ["nutrition_products.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_nutrition_product_submissions_user_id",
        "nutrition_product_submissions",
        ["user_id"],
    )
    op.create_index(
        "ix_nutrition_product_submissions_status_barcode",
        "nutrition_product_submissions",
        ["status", "barcode"],
    )
    op.create_index(
        "uq_nutrition_product_submissions_pending",
        "nutrition_product_submissions",
        ["user_id", "barcode"],
        unique=True,
        postgresql_where=sa.text("status = 'pending'"),
    )


def downgrade():
    op.drop_index("uq_nutrition_product_submissions_pending", table_name="nutrition_product_submissions")
    op.drop_index("ix_nutrition_product_submissions_status_barcode", table_name="nutrition_product_submissions")
    op.drop_index("ix_nutrition_product_submissions_user_id", table_name="nutrition_product_submissions")
    op.drop_table("nutrition_product_submissions")
