from backend.app.extensions import db


class SportActivity(db.Model):
    """One logged session of a sport outside the gym: a run, a match, a swim."""

    __tablename__ = "sport_activities"
    __table_args__ = (db.Index("ix_sport_activities_user_date", "user_id", "date"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    sport = db.Column(db.String(20), nullable=False)
    date = db.Column(db.Date, nullable=False)
    duration_min = db.Column(db.Integer, nullable=False)
    distance_km = db.Column(db.Numeric(6, 2))
    note = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
