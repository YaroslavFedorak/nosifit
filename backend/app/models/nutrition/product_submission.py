from datetime import datetime

from sqlalchemy.dialects.postgresql import JSONB

from backend.app.extensions import db


class ProductSubmission(db.Model):
    """A user's suggestion to add their own barcode product to the shared catalog.

    The values are a snapshot taken when the user submitted: the user may later
    edit or delete their product, and the reviewer judges what was sent.
    ``flags`` lists the automatic checks that looked suspicious; they never
    reject a submission, they only tell the reviewer where to look.
    """

    __tablename__ = "nutrition_product_submissions"

    STATUSES = ("pending", "approved", "rejected", "superseded")

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id = db.Column(
        db.Integer,
        db.ForeignKey("nutrition_products.id", ondelete="SET NULL"),
        nullable=True,
    )

    barcode = db.Column(db.String(14), nullable=False)
    name = db.Column(db.String(160), nullable=False)
    brand = db.Column(db.String(120), nullable=True)
    locale = db.Column(db.String(10), nullable=False)
    category = db.Column(db.String(32), nullable=False, default="other")

    kcal_per_100g = db.Column(db.Float, nullable=False)
    protein_per_100g = db.Column(db.Float, nullable=False)
    fat_per_100g = db.Column(db.Float, nullable=False)
    carbs_per_100g = db.Column(db.Float, nullable=False)
    fiber_per_100g = db.Column(db.Float, nullable=True)
    sugar_per_100g = db.Column(db.Float, nullable=True)
    saturated_fat_per_100g = db.Column(db.Float, nullable=True)
    salt_per_100g = db.Column(db.Float, nullable=True)
    liquid_ml_per_100g = db.Column(db.Float, nullable=False, default=0)
    default_unit = db.Column(db.String(8), nullable=False, default="g")
    grams_per_unit = db.Column(db.Float, nullable=False, default=1)

    status = db.Column(db.String(16), nullable=False, default="pending")
    flags = db.Column(JSONB, nullable=False, default=list)
    reject_reason = db.Column(db.String(200), nullable=True)

    reviewed_by_user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at = db.Column(db.DateTime, nullable=True)
    catalog_product_id = db.Column(
        db.Integer,
        db.ForeignKey("nutrition_products.id", ondelete="SET NULL"),
        nullable=True,
    )

    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        db.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected', 'superseded')",
            name="ck_nutrition_product_submissions_status",
        ),
        db.Index(
            "uq_nutrition_product_submissions_pending",
            "user_id",
            "barcode",
            unique=True,
            postgresql_where=db.text("status = 'pending'"),
        ),
        db.Index(
            "ix_nutrition_product_submissions_status_barcode",
            "status",
            "barcode",
        ),
    )

    def __repr__(self):
        return f"<ProductSubmission {self.id} {self.barcode} {self.status}>"
