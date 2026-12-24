from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as pg_insert

from backend.app.extensions import db
from backend.app.models.nutrition.goal_history import lock_profile_writes
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.user_profile import UserProfile
from backend.app.utils import clock
from backend.app.utils.validation import PROFILE_RANGES

# WHO adult BMI classes (kg/m2). They apply from 18 years; for children and
# adolescents BMI is read against age- and sex-specific growth charts, which
# are not available here, so no class is given below 18 or without an age.
ADULT_MIN_AGE = 18
BMI_CLASSES = (
    (18.5, "underweight"),
    (25.0, "normal"),
    (30.0, "overweight"),
)


def bmi_category(bmi, age):
    """WHO adult class of a BMI, or ``None`` when it should not be classified."""
    if bmi is None or age is None or age < ADULT_MIN_AGE:
        return None
    for upper, name in BMI_CLASSES:
        if bmi < upper:
            return name
    return "obese"


def calculate_bmi(weight, height_cm):
    """BMI rounded to 0.1, or ``None`` when weight or height is missing or implausible."""
    try:
        weight = float(weight)
        height_cm = float(height_cm)
    except (TypeError, ValueError):
        return None
    w_low, w_high, _ = PROFILE_RANGES["weight"]
    h_low, h_high, _ = PROFILE_RANGES["height"]
    if not (w_low <= weight <= w_high and h_low <= height_cm <= h_high):
        return None
    return round(weight / (height_cm / 100) ** 2, 1)


def get_current_weight(user_id):
    entry = UserWeight.query.filter_by(
        user_id=user_id,
        date=clock.today(),
    ).first()

    if entry is not None:
        return entry.weight

    profile = UserProfile.query.filter_by(
        user_id=user_id,
    ).first()

    if profile is not None:
        return profile.weight

    return None


def get_weight_data(user_id):
    profile = UserProfile.query.filter_by(
        user_id=user_id,
    ).first()

    weight = get_current_weight(
        user_id,
    )

    bmi = None
    category = None

    if profile is not None:
        bmi = calculate_bmi(weight, profile.height)
        category = bmi_category(bmi, profile.age)

    return {
        "weight": weight,
        "bmi": bmi,
        # None = not classified (under 18 or age unknown): a number only.
        "bmi_category": category,
        "bmi_classified": category is not None,
    }


def _weighing_on(user_id, day):
    return (
        db.session.query(UserWeight.weight)
        .filter_by(user_id=user_id, date=day)
        .scalar()
    )


def _newest_weighing(user_id):
    return (
        db.session.query(UserWeight.date, UserWeight.weight)
        .filter_by(user_id=user_id)
        .order_by(UserWeight.date.desc())
        .first()
    )


def can_weigh_in(user_id, day):
    """Whether a weighing can be saved for a day. One that is already there can be corrected however old it is."""
    return clock.can_be_logged(day) or _weighing_on(user_id, day) is not None


def record_weighing(user_id, weight, day):
    """Store a day's weighing in place of an earlier one; the caller commits.

    Call it after :func:`lock_profile_writes`. Every writer takes that lock
    before a weighing's row, so two of them cannot wait for each other.
    """
    table = UserWeight.__table__
    # One statement, so a repeated request cannot collide on the unique key.
    return db.session.execute(
        pg_insert(table)
        .values(user_id=user_id, date=day, weight=weight)
        .on_conflict_do_update(index_elements=["user_id", "date"], set_={"weight": weight})
        .returning(table.c.id)
    ).scalar_one()


def _locked_profile(user_id):
    """The profile as committed by the last writer, with the write lock held."""
    lock_profile_writes(db.session, user_id)
    return (
        UserProfile.query.filter_by(user_id=user_id)
        .populate_existing()
        .first()
    )


def update_user_weight(user, weight, day=None):
    """Save a weighing for a day (today by default). The newest one is the profile's weight."""
    day = day or clock.today()
    profile = _locked_profile(user.id)
    if profile is None:
        profile = UserProfile(user_id=user.id, training_location="home")
        db.session.add(profile)

    replaced = _weighing_on(user.id, day)
    entry_id = record_weighing(user.id, weight, day)

    is_newest = _newest_weighing(user.id).date == day
    before_sign_up = day < clock.today() and day < clock.local_date(user.created_at)
    # The weight given at sign-up is newer than a weighing from before the account.
    if is_newest and (not before_sign_up or profile.weight in (None, replaced)):
        profile.weight = weight

    db.session.commit()

    return db.session.get(UserWeight, entry_id)


def delete_user_weight(user, day):
    """Delete a day's weighing; False when there is none.

    A profile weight that came from it goes back to the weighing before, or to
    nothing when no weighing is left.
    """
    profile = _locked_profile(user.id)
    removed = db.session.execute(
        delete(UserWeight)
        .where(UserWeight.user_id == user.id, UserWeight.date == day)
        .returning(UserWeight.weight)
    ).scalar()
    if removed is None:
        db.session.rollback()
        return False

    newest = _newest_weighing(user.id)
    if profile is not None and profile.weight == removed and (newest is None or newest.date < day):
        profile.weight = newest.weight if newest is not None else None

    db.session.commit()
    return True
