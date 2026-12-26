from sqlalchemy.dialects.postgresql import JSONB

from backend.app.extensions import db


class SavedRequest(db.Model):
    """A save the client named with a key, so that a repeat of it is recognised."""

    __tablename__ = "saved_requests"
    __table_args__ = (
        db.UniqueConstraint("user_id", "action", "client_key", name="uq_saved_requests_user_action_key"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    action = db.Column(db.String(20), nullable=False)
    client_key = db.Column(db.String(64), nullable=False)
    result = db.Column(JSONB, nullable=False, server_default=db.text("'{}'::jsonb"))
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
