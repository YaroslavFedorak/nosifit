"""Sessions of sports outside the gym: what was done, how long, how far."""

import datetime as dt
from decimal import Decimal

from backend.app.extensions import db
from backend.app.models.sport_activity import SportActivity
from backend.app.services import saved_requests
from backend.app.utils import clock
from backend.app.utils.profile_options import SPORTS
from backend.app.utils.validation import ValidationError, clean_client_key

# Sports measured by distance as well as time.
DISTANCE_SPORTS = frozenset({"run", "walk", "cycle", "hike", "ski", "skate", "swim", "row"})
MAX_DURATION_MIN = 24 * 60
MAX_DISTANCE_KM = 1000
MAX_NOTE = 200
OLDEST_DAYS = 366
RECENT_LIMIT = 30
SUMMARY_WEEKS = 8


def _clean(data):
    sport = data.get("sport")
    if sport not in SPORTS:
        raise ValidationError("unknown sport")

    today = clock.today()
    raw_date = data.get("date")
    try:
        day = dt.date.fromisoformat(raw_date) if raw_date else today
    except (TypeError, ValueError):
        raise ValidationError("date must be YYYY-MM-DD") from None
    if day > today or day < today - dt.timedelta(days=OLDEST_DAYS):
        raise ValidationError("date out of range")

    duration = data.get("duration_min")
    if isinstance(duration, bool) or not isinstance(duration, int) or not 1 <= duration <= MAX_DURATION_MIN:
        raise ValidationError("duration_min must be 1-1440")

    distance = data.get("distance_km")
    if distance is not None:
        if sport not in DISTANCE_SPORTS:
            raise ValidationError("this sport has no distance")
        if isinstance(distance, bool) or not isinstance(distance, (int, float)) or not 0 < distance <= MAX_DISTANCE_KM:
            raise ValidationError("distance_km must be above 0 and at most 1000")
        distance = Decimal(str(round(float(distance), 2)))

    note = data.get("note")
    if note is not None:
        if not isinstance(note, str):
            raise ValidationError("note must be text")
        note = note.strip()[:MAX_NOTE] or None

    return {"sport": sport, "date": day, "duration_min": duration, "distance_km": distance, "note": note}


def _entry(row):
    return {
        "id": row.id,
        "sport": row.sport,
        "date": row.date.isoformat(),
        "duration_min": row.duration_min,
        "distance_km": float(row.distance_km) if row.distance_km is not None else None,
        "note": row.note,
    }


def add_activity(user_id, data):
    values = _clean(data)
    client_key = clean_client_key(data.get("client_key"))
    earlier = saved_requests.claim(user_id, "sport", client_key)
    if earlier:
        row = SportActivity.query.filter_by(id=earlier["id"], user_id=user_id).first()
        if row is not None:
            return _entry(row)

    row = SportActivity(user_id=user_id, **values)
    db.session.add(row)
    db.session.flush()
    saved_requests.record(user_id, "sport", client_key, {"id": row.id})
    db.session.commit()
    return _entry(row)


def delete_activity(user_id, activity_id):
    row = SportActivity.query.filter_by(id=activity_id, user_id=user_id).first()
    if row is None:
        return False
    db.session.delete(row)
    db.session.commit()
    return True


def activities(user_id, sport):
    """The latest sessions of one sport and the totals of the last weeks, Monday first."""
    if sport not in SPORTS:
        raise ValidationError("unknown sport")
    today = clock.today()
    first_week = today - dt.timedelta(days=today.weekday(), weeks=SUMMARY_WEEKS - 1)

    recent = (
        SportActivity.query.filter_by(user_id=user_id, sport=sport)
        .order_by(SportActivity.date.desc(), SportActivity.id.desc())
        .limit(RECENT_LIMIT)
        .all()
    )
    in_range = SportActivity.query.filter(
        SportActivity.user_id == user_id,
        SportActivity.sport == sport,
        SportActivity.date >= first_week,
    ).all()

    weeks = []
    for index in range(SUMMARY_WEEKS):
        start = first_week + dt.timedelta(weeks=index)
        rows = [row for row in in_range if start <= row.date < start + dt.timedelta(days=7)]
        distance = sum((row.distance_km for row in rows if row.distance_km is not None), Decimal(0))
        weeks.append({
            "start": start.isoformat(),
            "sessions": len(rows),
            "minutes": sum(row.duration_min for row in rows),
            "distance_km": float(distance) if sport in DISTANCE_SPORTS else None,
        })

    return {
        "sport": sport,
        "has_distance": sport in DISTANCE_SPORTS,
        "items": [_entry(row) for row in recent],
        "weeks": weeks,
    }
