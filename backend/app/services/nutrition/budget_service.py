"""The week's calories as one budget, Monday to Sunday.

The week's budget is the sum of its days' targets. A person may give a few
weekdays a bigger share: every other day then gives up to ``BIG_DAY_SHIFT``
kcal to them, so the week's total stays the same.

Today's share follows what the earlier days of the week ate: a day over its
share leaves less for the days ahead, a day under leaves more. Earlier days
without entries count as their planned share, because nothing is known about
them, and a guessed zero would hand the rest of the week a windfall.
"""
from __future__ import annotations

from datetime import timedelta

from backend.app.models.user_profile import UserProfile
from backend.app.services.nutrition.goals_service import get_goals, goals_for_day, goals_timeline
from backend.app.services.nutrition.stats_service import _daily_energy
from backend.app.utils import clock
from backend.app.utils.validation import ValidationError

BIG_DAY_SHIFT = 150
# No day's share goes below this, however the week is split or paid back: a
# common lower limit for an unsupervised diet. A target already below it is
# left as it is.
KCAL_FLOOR = 1200
# Paying back a big weekend on a Monday must not turn into a crash diet, and
# a light start must not turn Sunday into a feast: today's share stays within
# this part of its plan, whatever the earlier days did.
TODAY_SWING = 0.2


def big_days_of(profile) -> list[int]:
    raw = getattr(profile, "big_days", None) or ""
    return sorted({int(day) for day in raw.split(",") if day.isdigit() and int(day) < 7})


def clean_big_days(value) -> str | None:
    """The stored form of a list of weekdays (0 = Monday), or None for an even week."""
    if not isinstance(value, list) or any(isinstance(day, bool) or not isinstance(day, int) or not 0 <= day <= 6 for day in value):
        raise ValidationError("big_days")
    days = sorted(set(value))
    if len(days) == 7:
        raise ValidationError("big_days")
    return ",".join(str(day) for day in days) or None


def week_plan(base: list[int], big_days: list[int]) -> list[int]:
    """Each day's share of the week from each day's own target."""
    if not big_days:
        return list(base)
    given = {index: min(BIG_DAY_SHIFT, max(0, kcal - KCAL_FLOOR)) for index, kcal in enumerate(base) if index not in big_days}
    extra = sum(given.values()) / len(big_days)
    return [round(kcal + extra) if index in big_days else kcal - given[index] for index, kcal in enumerate(base)]


def week_budget(user_id):
    current = get_goals(user_id)
    profile = UserProfile.query.filter_by(user_id=user_id).first()
    big_days = big_days_of(profile)
    if not current["available"]:
        return {"available": False, "big_days": big_days}

    today = clock.today()
    start = today - timedelta(days=today.weekday())
    end = start + timedelta(days=6)
    dates = [start + timedelta(days=index) for index in range(7)]
    timeline = goals_timeline(user_id, start, end)
    base = []
    for day in dates:
        goals = goals_for_day(timeline, current, day) if day <= today else current
        base.append(goals["calories"] if goals.get("available") else current["calories"])
    plan = week_plan(base, big_days)

    daily = _daily_energy(user_id, start, today)
    eaten = [daily[day][0] if day in daily and daily[day][1] else None for day in dates]

    index = today.weekday()
    counted = sum(eaten[i] if eaten[i] is not None else plan[i] for i in range(index))
    total = sum(plan)
    ahead = sum(plan[index:])
    share = plan[index] * (total - counted) / ahead if ahead > 0 else plan[index]
    low = max(plan[index] * (1 - TODAY_SWING), min(KCAL_FLOOR, plan[index]))
    high = plan[index] * (1 + TODAY_SWING)
    target = round(min(max(share, low), high))

    return {
        "available": True,
        "from": start.isoformat(),
        "to": end.isoformat(),
        "total": total,
        "eaten": sum(kcal for kcal in eaten if kcal is not None),
        "left": total - counted - (eaten[index] or 0),
        "unknown_days": sum(1 for i in range(index) if eaten[i] is None),
        "big_days": big_days,
        "today": {"date": today.isoformat(), "plan": plan[index], "target": target, "eaten": eaten[index]},
        "days": [{"date": day.isoformat(), "plan": plan[i], "eaten": eaten[i]} for i, day in enumerate(dates)],
    }
