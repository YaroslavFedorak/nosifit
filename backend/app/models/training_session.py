from backend.app.extensions import db


class TrainingSession(db.Model):
    __tablename__ = "training_sessions"
    __table_args__ = (
        # One session per plan and date: completing a plan day is idempotent.
        db.Index(
            "uq_training_sessions_plan_date",
            "plan_id",
            "plan_date",
            unique=True,
            postgresql_where=db.text("plan_id IS NOT NULL"),
        ),
        db.Index(
            "uq_training_sessions_client_key",
            "user_id",
            "client_key",
            unique=True,
            postgresql_where=db.text("client_key IS NOT NULL"),
        ),
    )

    id = db.Column(
        db.Integer,
        primary_key=True,
    )

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
    )

    started_at = db.Column(
        db.DateTime,
    )

    finished_at = db.Column(
        db.DateTime,
    )

    status = db.Column(
        db.String(20),
    )

    # Set when the session completes a day of a weekly plan.
    plan_id = db.Column(
        db.Integer,
        db.ForeignKey("te_training_plans.id", ondelete="SET NULL"),
    )

    plan_day = db.Column(db.String(3))

    plan_date = db.Column(db.Date)

    # Made up by the client that created the session: a save repeated because
    # its answer was lost is recognised by it.
    client_key = db.Column(db.String(64))

    fatigue_before = db.Column(
        db.Integer,
    )

    fatigue_after = db.Column(
        db.Integer,
    )

    muscle_loads = db.Column(
        db.JSON,
        default=dict,
    )

    rpe_avg = db.Column(
        db.Float,
    )

    user = db.relationship(
        "User",
        back_populates="training_sessions",
    )

    exercises = db.relationship(
        "SessionExercise",
        back_populates="session",
        cascade="all, delete-orphan",
    )


class SessionExercise(db.Model):
    __tablename__ = "session_exercises"

    id = db.Column(
        db.Integer,
        primary_key=True,
    )

    session_id = db.Column(
        db.Integer,
        db.ForeignKey("training_sessions.id"),
        nullable=False,
    )

    exercise_id = db.Column(
        db.String(64),
        nullable=False,
    )

    sets_planned = db.Column(
        db.Integer,
        nullable=True,
    )

    sets_done = db.Column(
        db.Integer,
        default=0,
    )

    reps_planned = db.Column(
        db.String(32),
        nullable=True,
    )

    reps_done = db.Column(
        db.String(32),
    )

    # Seconds per set for duration exercises; reps_* stay empty for them.
    duration_sec_planned = db.Column(
        db.Integer,
        nullable=True,
    )

    duration_sec_done = db.Column(
        db.Integer,
        nullable=True,
    )

    load_planned = db.Column(
        db.Float,
        nullable=True,
    )

    load_done = db.Column(
        db.Float,
    )

    rpe = db.Column(
        db.Float,
    )

    # Each set as logged: [{"reps": 12, "load": 60.0}, ...] or
    # [{"duration_sec": 45, "load": 0.0}, ...]. sets_done / reps_done /
    # duration_sec_done / load_done are derived from it (see
    # prescription.aggregate_set_entries); null for rows logged before.
    set_entries = db.Column(
        db.JSON,
        nullable=True,
    )

    session = db.relationship(
        "TrainingSession",
        back_populates="exercises",
    )

