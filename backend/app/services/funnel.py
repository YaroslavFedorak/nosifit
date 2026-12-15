"""Where new visitors drop off before they sign up.

Each step is a plain daily counter (models/ops.py: FunnelCount). The browser
counts the landing and each onboarding screen through POST /funnel, and only
once the visitor has tapped, scrolled or pressed a key: crawlers and link
scanners render pages too but never touch them. After sign-up the users and
activity_events tables take over: registrations and first actions.
"""

import re
from datetime import date, datetime, timezone

from sqlalchemy import text

from backend.app.extensions import db

# The onboarding screens, in the order of frontend/src/pages/Onboarding.tsx.
ONBOARDING = (
    ("welcome", "Онбординг: перший екран"),
    ("goal", "Ціль"),
    ("sex", "Стать"),
    ("age", "Вік"),
    ("height", "Зріст"),
    ("weight", "Вага"),
    ("activity", "Активність"),
    ("sports", "Види спорту"),
    ("workouts", "Тренувань на тиждень"),
    ("steps", "Кроки"),
    ("budget", "Тижневий бюджет калорій"),
    ("split", "Розподіл калорій по днях"),
    ("loading", "Будуємо план"),
    ("result", "Готовий план"),
)
STEPS = {"landing": "Головна сторінка", **{f"ob_{key}": label for key, label in ONBOARDING}}

# Crawlers, link previews and link scanners ("Google-Safety") are not visitors.
_ROBOT = re.compile(r"bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python|headless|google", re.I)


def is_robot(user_agent: str | None) -> bool:
    return not user_agent or bool(_ROBOT.search(user_agent))


def count_step(step: str, day: date | None = None) -> bool:
    if step not in STEPS:
        return False
    db.session.execute(
        text(
            "INSERT INTO funnel_counts (day, step, count) VALUES (:day, :step, 1) "
            "ON CONFLICT (day, step) DO UPDATE SET count = funnel_counts.count + 1"
        ),
        {"day": day or datetime.now(timezone.utc).date(), "step": step},
    )
    db.session.commit()
    return True


def funnel_section(start: date, end: date) -> dict:
    counts = dict(
        db.session.execute(
            text(
                "SELECT step, sum(count) FROM funnel_counts "
                "WHERE day BETWEEN :s AND :e GROUP BY step"
            ),
            {"s": start, "e": end},
        ).all()
    )
    since = db.session.execute(text("SELECT min(day) FROM funnel_counts")).scalar()
    registered, activated = db.session.execute(
        text(
            "SELECT count(*), count(*) FILTER (WHERE EXISTS "
            "(SELECT 1 FROM activity_events a WHERE a.user_id = u.id)) "
            "FROM users u WHERE CAST(u.created_at AS date) BETWEEN :s AND :e"
        ),
        {"s": start, "e": end},
    ).one()
    return {
        "since": since.isoformat() if since else None,
        "steps": [
            {"step": key, "label": label, "count": int(counts.get(key) or 0)}
            for key, label in STEPS.items()
        ],
        "registered": registered,
        "activated": activated,
    }
