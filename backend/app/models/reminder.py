from backend.app.extensions import db


class Reminder(db.Model):
    """A reminder the Telegram bot sends on chosen weekdays at a local time."""

    __tablename__ = "reminders"
    __table_args__ = (db.UniqueConstraint("user_id", "kind", name="uq_reminders_user_kind"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind = db.Column(db.String(20), nullable=False)
    enabled = db.Column(db.Boolean, nullable=False, default=True)
    time = db.Column(db.Time, nullable=False)
    # Weekdays, 0 = Monday, joined by commas.
    days = db.Column(db.String(20), nullable=False)
    # The interface language when the reminder was saved: the message is sent in it.
    locale = db.Column(db.String(5), nullable=False)
    last_sent_on = db.Column(db.Date)
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())
