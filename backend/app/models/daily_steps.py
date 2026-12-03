from backend.app.extensions import db


class DailySteps(db.Model):
    """The steps walked on one day, as the person entered them."""

    __tablename__ = "daily_steps"
    __table_args__ = (db.UniqueConstraint("user_id", "date", name="uq_daily_steps_user_date"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    date = db.Column(db.Date, nullable=False)
    steps = db.Column(db.Integer, nullable=False)
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())
