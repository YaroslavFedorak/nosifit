from backend.app.extensions import db


class FunnelCount(db.Model):
    """How many visitors reached a step before signing up, per UTC day.

    Only a counter: no user, cookie, IP or anything else that leads back to a
    person.
    """

    __tablename__ = "funnel_counts"

    day = db.Column(db.Date, primary_key=True)
    step = db.Column(db.String(24), primary_key=True)
    count = db.Column(db.Integer, nullable=False, default=0)


class BackupRun(db.Model):
    """One database copy that restored and uploaded, written by ops/db-backup/backup.sh."""

    __tablename__ = "backup_runs"

    id = db.Column(db.Integer, primary_key=True)
    finished_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now())
    size_bytes = db.Column(db.BigInteger, nullable=False)
    tables = db.Column(db.Integer, nullable=False)
