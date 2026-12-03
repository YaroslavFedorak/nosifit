"""Daily steps: one number per day, entered by hand, read back over a range."""

import datetime as dt

from backend.app.extensions import db
from backend.app.models.daily_steps import DailySteps
from backend.app.models.user_profile import UserProfile
from backend.app.utils import clock
from backend.app.utils.validation import ValidationError

MAX_STEPS = 100_000
OLDEST_DAYS = 2 * 366
MAX_RANGE_DAYS = 2 * 366
DEFAULT_RANGE_DAYS = 7


def _day(value, name):
    try:
        return dt.date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{name} must be YYYY-MM-DD") from None


def _loggable(day):
    today = clock.today()
    if day > today or day < today - dt.timedelta(days=OLDEST_DAYS):
        raise ValidationError("date out of range")
    return day


def set_steps(user_id, date_text, steps):
    """Store the day's steps; 0 clears the day, so an empty day never reads as zero."""
    day = _loggable(_day(date_text, "date"))
    if isinstance(steps, bool) or not isinstance(steps, int) or not 0 <= steps <= MAX_STEPS:
        raise ValidationError("steps must be 0-100000")

    row = DailySteps.query.filter_by(user_id=user_id, date=day).first()
    if steps == 0:
        if row is not None:
            db.session.delete(row)
            db.session.commit()
        return {"date": day.isoformat(), "steps": None}
    if row is None:
        row = DailySteps(user_id=user_id, date=day, steps=steps)
        db.session.add(row)
    else:
        row.steps = steps
    db.session.commit()
    return {"date": day.isoformat(), "steps": steps}


def steps_range(user_id, start_text=None, end_text=None):
    today = clock.today()
    end = _day(end_text, "to") if end_text else today
    start = _day(start_text, "from") if start_text else end - dt.timedelta(days=DEFAULT_RANGE_DAYS - 1)
    if start > end or (end - start).days >= MAX_RANGE_DAYS:
        raise ValidationError("the range must run forward and span at most two years")

    rows = (
        DailySteps.query.filter(DailySteps.user_id == user_id, DailySteps.date >= start, DailySteps.date <= end)
        .order_by(DailySteps.date)
        .all()
    )
    profile = UserProfile.query.filter_by(user_id=user_id).first()
    goal = profile.steps_goal if profile else None

    total = sum(row.steps for row in rows)
    best = max(rows, key=lambda row: row.steps, default=None)
    return {
        "from": start.isoformat(),
        "to": end.isoformat(),
        "goal": goal,
        # Only days with a record: a day without one is unknown, not zero.
        "days": [{"date": row.date.isoformat(), "steps": row.steps} for row in rows],
        "total": total,
        "average": round(total / len(rows)) if rows else None,
        "days_logged": len(rows),
        "days_at_goal": sum(1 for row in rows if goal and row.steps >= goal),
        "best": {"date": best.date.isoformat(), "steps": best.steps} if best else None,
    }
