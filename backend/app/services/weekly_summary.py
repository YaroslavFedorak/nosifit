"""The numbers of one Monday-to-Sunday week for the bot's weekly summary.

Each number is None (or 0 for counts) when nothing was logged, so the
message can leave its line out instead of showing a zero.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import func, text

from backend.app.extensions import db
from backend.app.models.daily_steps import DailySteps
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.recovery.sleep_entry import SleepEntry
from backend.app.models.sport_activity import SportActivity
from backend.app.models.training_session import SessionExercise, TrainingSession
from backend.app.services.nutrition.stats_service import _daily_energy
from backend.app.utils import clock


@dataclass(frozen=True)
class WeekNumbers:
    active_days: int
    previous_active_days: int
    avg_kcal: int | None
    workouts: int
    weight: float | None
    weight_change: float | None
    avg_sleep_minutes: int | None
    avg_steps: int | None

    @property
    def empty(self) -> bool:
        return not (
            self.active_days
            or self.avg_kcal
            or self.workouts
            or self.weight is not None
            or self.avg_sleep_minutes
            or self.avg_steps
        )


# The local day of every record a person keeps: food, water, weight, a
# workout, sleep, a ticked habit, steps. Timestamps become days in the
# application's zone (training sessions store naive UTC).
_ENTRY_DAYS = """
    SELECT m.date AS day FROM meals m
     WHERE m.user_id = :user_id AND EXISTS (SELECT 1 FROM meal_items i WHERE i.meal_id = m.id)
    UNION ALL SELECT date FROM user_water WHERE user_id = :user_id AND amount > 0
    UNION ALL SELECT date FROM user_weight_history WHERE user_id = :user_id
    UNION ALL SELECT CAST((s.started_at AT TIME ZONE 'UTC') AT TIME ZONE :zone AS date) FROM training_sessions s
     WHERE s.user_id = :user_id AND EXISTS (SELECT 1 FROM session_exercises e WHERE e.session_id = s.id)
    UNION ALL SELECT date FROM sport_activities WHERE user_id = :user_id
    UNION ALL SELECT CAST(sleep_end AT TIME ZONE :zone AS date) FROM recovery_sleep_entries WHERE user_id = :user_id
    UNION ALL SELECT date FROM recovery_habit_logs WHERE user_id = :user_id AND completed IS TRUE
    UNION ALL SELECT date FROM daily_steps WHERE user_id = :user_id AND steps > 0
"""


def _zone() -> str:
    return clock.app_timezone().key


def entry_days(user_id: int, first: date, last: date) -> set[date]:
    rows = db.session.execute(
        text(f"SELECT DISTINCT day FROM ({_ENTRY_DAYS}) AS entries WHERE day BETWEEN :first AND :last"),
        {"user_id": user_id, "zone": _zone(), "first": first, "last": last},
    )
    return {row[0] for row in rows}


def last_entry_day(user_id: int, until: date) -> date | None:
    return db.session.execute(
        text(f"SELECT max(day) FROM ({_ENTRY_DAYS}) AS entries WHERE day <= :until"),
        {"user_id": user_id, "zone": _zone(), "until": until},
    ).scalar()


def _avg_kcal(user_id: int, first: date, last: date) -> int | None:
    days = [kcal for kcal, entries in _daily_energy(user_id, first, last).values() if entries and kcal > 0]
    return round(sum(days) / len(days)) if days else None


def _workouts(user_id: int, first: date, last: date) -> int:
    start, _ = clock.day_bounds_utc(first)
    _, end = clock.day_bounds_utc(last)
    sessions = (
        db.session.query(func.count(TrainingSession.id))
        .filter(
            TrainingSession.user_id == user_id,
            TrainingSession.started_at >= start,
            TrainingSession.started_at <= end,
            db.session.query(SessionExercise.id).filter(SessionExercise.session_id == TrainingSession.id).exists(),
        )
        .scalar()
        or 0
    )
    sports = (
        db.session.query(func.count(SportActivity.id))
        .filter(SportActivity.user_id == user_id, SportActivity.date >= first, SportActivity.date <= last)
        .scalar()
        or 0
    )
    return sessions + sports


def _weights(user_id: int, first: date, last: date) -> list[float]:
    rows = (
        UserWeight.query.filter(UserWeight.user_id == user_id, UserWeight.date >= first, UserWeight.date <= last)
        .order_by(UserWeight.date.asc())
        .all()
    )
    return [row.weight for row in rows]


def _weight(user_id: int, first: date, last: date) -> tuple[float | None, float | None]:
    """The week's last weigh-in and its change since the week before (else since the week's first)."""
    week = _weights(user_id, first, last)
    if not week:
        return None, None
    before = _weights(user_id, first - timedelta(days=7), first - timedelta(days=1))
    if before:
        return week[-1], round(week[-1] - before[-1], 1)
    if len(week) > 1:
        return week[-1], round(week[-1] - week[0], 1)
    return week[-1], None


def _avg_sleep(user_id: int, first: date, last: date) -> int | None:
    start, _ = clock.day_bounds(first)
    _, end = clock.day_bounds(last)
    average = (
        db.session.query(func.avg(SleepEntry.duration_minutes))
        .filter(
            SleepEntry.user_id == user_id,
            SleepEntry.sleep_end >= start,
            SleepEntry.sleep_end <= end,
            SleepEntry.duration_minutes > 0,
        )
        .scalar()
    )
    return round(average) if average else None


def _avg_steps(user_id: int, first: date, last: date) -> int | None:
    average = (
        db.session.query(func.avg(DailySteps.steps))
        .filter(
            DailySteps.user_id == user_id,
            DailySteps.date >= first,
            DailySteps.date <= last,
            DailySteps.steps > 0,
        )
        .scalar()
    )
    return round(average) if average else None


def collect_week(user_id: int, week_start: date) -> WeekNumbers:
    last = week_start + timedelta(days=6)
    weight, change = _weight(user_id, week_start, last)
    return WeekNumbers(
        active_days=len(entry_days(user_id, week_start, last)),
        previous_active_days=len(entry_days(user_id, week_start - timedelta(days=7), week_start - timedelta(days=1))),
        avg_kcal=_avg_kcal(user_id, week_start, last),
        workouts=_workouts(user_id, week_start, last),
        weight=weight,
        weight_change=change,
        avg_sleep_minutes=_avg_sleep(user_id, week_start, last),
        avg_steps=_avg_steps(user_id, week_start, last),
    )
