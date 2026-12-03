from backend.app.extensions import db


class UserProfile(db.Model):
    __tablename__ = "user_profiles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), nullable=False, unique=True
    )

    # Core profile flags
    training_location = db.Column(db.String(32), nullable=False)  # home, gym, outdoor
    wants_nutrition = db.Column(db.Boolean, default=False)
    wants_recovery = db.Column(db.Boolean, default=False)

    onboarding_completed = db.Column(db.Boolean, default=False)

    # Physical data
    weight = db.Column(db.Float)
    height = db.Column(db.Float)
    age = db.Column(db.Integer)
    gender = db.Column(db.String(10))

    # Activity & goals
    activity = db.Column(db.String(10))
    goal = db.Column(db.String(20))
    experience = db.Column(db.String(50))
    workouts_per_week = db.Column(db.Integer)

    # From the onboarding before sign-up: a daily step goal and the chosen
    # sports, as ids of profile_options.SPORTS joined by commas.
    steps_goal = db.Column(db.Integer)
    sports = db.Column(db.String(255))
    # Weekdays (0 = Monday) that get a bigger share of the week's calories,
    # joined by commas; empty means every day gets the same.
    big_days = db.Column(db.String(20))

    user = db.relationship("User", backref=db.backref("profile", uselist=False))

    def __repr__(self):
        return f"<UserProfile id={self.id} user_id={self.user_id}>"

