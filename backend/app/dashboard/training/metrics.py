from datetime import datetime

from backend.app.training.exercises.catalog import known_muscle_slugs


def calculate_training_score(session):
    if not session or session.status != "finished":
        return None

    exercise_count = len(session.exercises)

    if exercise_count == 0:
        return 0

    duration = _duration(session)
    sets = sum(_performed_sets(row) for row in session.exercises)

    exercise_score = min(exercise_count / 8.0, 1.0) * 35
    duration_score = min(duration / 90.0, 1.0) * 25
    sets_score = min(sets / 20.0, 1.0) * 40

    score = exercise_score + duration_score + sets_score

    return max(
        0,
        min(
            100,
            int(round(score)),
        ),
    )


def _performed_sets(row):
    # Zero means "not filled in": rows fall back to the planned sets, as in
    # prescription.performed_values.
    for value in (row.sets_done, row.sets_planned):
        try:
            sets = int(value or 0)
        except (TypeError, ValueError):
            continue
        if sets > 0:
            return sets
    return 0


def analyze_muscles(muscle_loads):
    if not isinstance(muscle_loads, dict):
        return {
            "weak": [],
            "balanced": [],
            "overloaded": [],
        }

    values = {}

    for muscle, load in muscle_loads.items():
        # Sessions finished before the v2 model stored exercise ids here.
        if str(muscle) not in known_muscle_slugs():
            continue
        try:
            value = float(load or 0)
        except (TypeError, ValueError):
            continue

        if value >= 0:
            values[str(muscle)] = value

    positive = [value for value in values.values() if value > 0]

    if not positive:
        return {
            "weak": [],
            "balanced": [],
            "overloaded": [],
        }

    average = sum(positive) / len(positive)

    weak = []
    balanced = []
    overloaded = []

    for muscle, value in sorted(
        values.items(),
        key=lambda item: item[1],
    ):
        if value < average * 0.55:
            weak.append(muscle)
        elif value > average * 1.6:
            overloaded.append(muscle)
        else:
            balanced.append(muscle)

    return {
        "weak": weak[:6],
        "balanced": balanced[:6],
        "overloaded": overloaded[:6],
    }


def _duration(session):
    if not session.started_at:
        return 0

    end = session.finished_at or datetime.utcnow()

    seconds = (end - session.started_at).total_seconds()

    if seconds <= 0:
        return 0

    return int(round(seconds / 60))

