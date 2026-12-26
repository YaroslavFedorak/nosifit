"""Workouts of past days: logging, correcting and deleting them, and what follows from it."""

import datetime as dt

import pytest
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models import User
from backend.app.models.recovery.daily_recovery_snapshot import DailyRecoverySnapshot
from backend.app.models.recovery.sleep_entry import SleepEntry
from backend.app.models.training_session import SessionExercise, TrainingSession
from backend.app.services.dashboard import aggregator
from backend.app.services.recovery.snapshot_service import SnapshotService
from backend.app.services.training import plan_service
from backend.app.services.training.model import TrainingModelService
from backend.app.training.exercises.catalog import load_exercise_catalog
from backend.app.training.models.exercise import Exercise
from backend.app.training.models.training_plan import TrainingPlan
from backend.app.utils import clock

COMPLETE = "/api/training/sessions/complete"
KEY = "5f0c9b7e2d4a4f1c8e6b3a9d7c5e1f20"
HOUR = dt.timedelta(hours=1)


def day(ago):
    return clock.today() - dt.timedelta(days=ago)


def at(ago, hour, minute=0):
    """A local time of a past day as the naive UTC the sessions are stored in."""
    return clock.to_naive_utc(dt.datetime.combine(day(ago), dt.time(hour, minute), tzinfo=clock.app_timezone()))


@pytest.fixture
def catalog(app):
    for item in load_exercise_catalog():
        db.session.add(Exercise(**item))
    db.session.commit()
    return {row.slug: row.id for row in Exercise.query.all()}


@pytest.fixture
def signed_in(client, user, catalog):
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


def sets(catalog, slug, *entries, **values):
    """One exercise as a client sends it: ``sets(catalog, "bench-press", (10, 60), (8, 62.5))``."""
    key = "duration_sec" if slug == "plank" else "reps"
    return {
        "exercise": {"id": catalog[slug]},
        "set_entries": [{key: amount, "load": load} for amount, load in entries],
        **values,
    }


def stored(user, catalog, started, finished=None, exercises=(("bench-press", 3),), **values):
    session = TrainingSession(
        user_id=user.id, status="finished", started_at=started, finished_at=finished or started, **values
    )
    db.session.add(session)
    db.session.flush()
    for slug, count in exercises:
        db.session.add(SessionExercise(
            session_id=session.id, exercise_id=catalog[slug], sets_done=count, reps_done="10", load_done=60
        ))
    db.session.commit()
    return session


def send(client, exercises, **body):
    return client.post(COMPLETE, json={"exercises": exercises, **body})


def save(client, exercises, **body):
    response = send(client, exercises, **body)
    assert response.status_code == 200, response.get_json()
    return response.get_json()


def workouts(client, ago):
    response = client.get(f"/api/training/day/{day(ago)}")
    assert response.status_code == 200, response.get_json()
    return response.get_json()["sessions"]


def in_history(client, ago):
    """A day as the history list and the calendar get it."""
    days = client.get(f"/api/training/heatmap?year={day(ago).year}").get_json()["days"]
    return next(item for item in days if item["date"] == day(ago).isoformat())


def hard_sets(client, ago):
    return in_history(client, ago)["hard_sets"]


def on_the_page(client, ago):
    """How many sets the page of a day lists."""
    return sum(len(exercise["set_entries"]) for workout in workouts(client, ago) for exercise in workout["exercises"])


# --- logging a forgotten day --------------------------------------------------------------


def test_a_workout_is_recorded_on_the_day_it_was_done(signed_in, user, catalog):
    saved = save(signed_in, [sets(catalog, "bench-press", (10, 60), (8, 62.5))], date=day(3).isoformat())

    assert saved["date"] == day(3).isoformat()
    session = TrainingSession.query.one()
    assert (session.id, session.status) == (saved["id"], "finished")
    assert session.started_at == session.finished_at == at(3, 12)
    assert [workout["session_id"] for workout in workouts(signed_in, 3)] == [saved["id"]]
    assert hard_sets(signed_in, 3) > 0 and hard_sets(signed_in, 0) == 0
    assert signed_in.get("/api/training/sessions/today").get_json()["session"] is None


@pytest.mark.parametrize("ago", [-1, 366])
def test_only_the_last_year_can_be_filled_in(signed_in, catalog, ago):
    response = send(signed_in, [sets(catalog, "bench-press", (10, 60))], date=day(ago).isoformat())

    assert (response.status_code, response.get_json()["error"]) == (400, "invalid_input")
    assert TrainingSession.query.count() == 0


def test_a_day_exactly_a_year_back_can_be_filled_in(signed_in, catalog):
    saved = save(signed_in, [sets(catalog, "bench-press", (10, 60))], date=day(365).isoformat())

    assert [workout["session_id"] for workout in workouts(signed_in, 365)] == [saved["id"]]


@pytest.mark.parametrize("value", ["yesterday", "2026-02-30", "", 20261201, ["2026-12-01"]])
def test_a_malformed_date_is_rejected(signed_in, catalog, value):
    response = send(signed_in, [sets(catalog, "bench-press", (10, 60))], date=value)

    assert (response.status_code, response.get_json()["error"]) == (400, "invalid_input")
    assert TrainingSession.query.count() == 0


def test_logging_a_past_day_leaves_the_workout_in_progress_alone(signed_in, catalog):
    active = signed_in.post("/api/training/sessions/start", json={}).get_json()["id"]

    save(signed_in, [sets(catalog, "bench-press", (10, 60))], date=day(2).isoformat())

    assert db.session.get(TrainingSession, active).status == "active"


def test_a_past_day_sent_again_under_its_key_is_one_workout(signed_in, catalog):
    bench, plank = sets(catalog, "bench-press", (10, 60)), sets(catalog, "plank", (45, 0))

    first = save(signed_in, [bench], date=day(3).isoformat(), client_key=KEY)
    again = save(signed_in, [bench, plank], date=day(3).isoformat(), client_key=KEY)

    session = TrainingSession.query.one()
    assert first["id"] == again["id"] == session.id
    assert session.started_at == session.finished_at == at(3, 12)
    assert [exercise["slug"] for exercise in workouts(signed_in, 3)[0]["exercises"]] == ["bench-press", "plank"]


def test_a_key_does_not_reach_a_workout_of_another_day(signed_in, catalog):
    save(signed_in, [sets(catalog, "bench-press", (10, 60))], date=day(5).isoformat(), client_key=KEY)

    for exercises in ([sets(catalog, "squat", (5, 100))], []):
        response = send(signed_in, exercises, date=day(2).isoformat(), client_key=KEY)
        assert (response.status_code, response.get_json()["error"]) == (404, "session_not_found")

    assert TrainingSession.query.count() == 1
    assert [exercise["slug"] for exercise in workouts(signed_in, 5)[0]["exercises"]] == ["bench-press"]


# --- correcting one -----------------------------------------------------------------------


def test_correcting_a_workout_replaces_it_and_keeps_its_times(signed_in, user, catalog):
    old = stored(user, catalog, at(4, 18), at(4, 19), fatigue_before=2, fatigue_after=4)

    saved = save(
        signed_in,
        [sets(catalog, "squat", (5, 100), (5, 110)), sets(catalog, "plank", (45, 0))],
        session_id=old.id, date=day(4).isoformat(),
    )

    db.session.expire_all()
    session = TrainingSession.query.one()
    assert (saved["id"], saved["date"]) == (session.id, day(4).isoformat())
    assert (session.started_at, session.finished_at) == (at(4, 18), at(4, 19))
    assert (session.fatigue_before, session.fatigue_after) == (2, 4)
    assert "quads" in session.muscle_loads and "chest" not in session.muscle_loads
    assert [exercise["slug"] for exercise in workouts(signed_in, 4)[0]["exercises"]] == ["squat", "plank"]


def test_a_workout_older_than_a_year_can_still_be_corrected(signed_in, user, catalog):
    old = stored(user, catalog, at(400, 18))

    save(signed_in, [sets(catalog, "squat", (5, 100))], session_id=old.id, date=day(400).isoformat())

    assert [exercise["slug"] for exercise in workouts(signed_in, 400)[0]["exercises"]] == ["squat"]


def test_removing_every_exercise_deletes_the_workout(signed_in, user, catalog):
    old = stored(user, catalog, at(2, 18))
    kept = stored(user, catalog, at(2, 9))

    removed = save(signed_in, [], session_id=old.id, date=day(2).isoformat())

    assert removed["deleted"] is True and removed["id"] is None
    assert [session.id for session in TrainingSession.query.all()] == [kept.id]
    assert SessionExercise.query.filter_by(session_id=old.id).count() == 0


def test_an_empty_past_day_is_not_recorded(signed_in):
    assert save(signed_in, [], date=day(2).isoformat())["deleted"] is False
    assert TrainingSession.query.count() == 0


def test_a_correction_is_never_saved_as_a_copy(signed_in, user, catalog):
    """An id of another day, of another user or of nothing: the client's list is out of date."""
    stranger = User(username="other", email="other@example.com", password=generate_password_hash("password123"))
    db.session.add(stranger)
    db.session.commit()
    ids = [stored(user, catalog, at(5, 18)).id, stored(stranger, catalog, at(2, 18)).id, 999999, "garbage"]

    for session_id in ids:
        for exercises in ([sets(catalog, "squat", (5, 100))], []):
            response = send(signed_in, exercises, session_id=session_id, date=day(2).isoformat(), client_key=KEY)
            assert (response.status_code, response.get_json()["error"]) == (404, "session_not_found")

    assert TrainingSession.query.count() == 2
    assert {row.exercise_id for row in SessionExercise.query.all()} == {catalog["bench-press"]}


def test_a_day_lists_what_is_needed_to_correct_it(signed_in, user, catalog):
    save(
        signed_in,
        [sets(catalog, "bench-press", (10, 60), (8, 62.5), rpe=8.5), sets(catalog, "plank", (45, 0))],
        date=day(1).isoformat(),
    )

    bench, plank = workouts(signed_in, 1)[0]["exercises"]
    assert bench["set_entries"] == [{"reps": 10, "load": 60.0}, {"reps": 8, "load": 62.5}]
    assert (bench["rpe"], bench["accepts_load"], plank["accepts_load"]) == (8.5, True, False)
    assert plank["set_entries"] == [{"duration_sec": 45, "load": 0.0}]


def test_a_day_logged_before_sets_were_stored_repeats_one_set(signed_in, user, catalog):
    stored(user, catalog, at(1, 18))

    assert workouts(signed_in, 1)[0]["exercises"][0]["set_entries"] == [{"reps": 10, "load": 60.0}] * 3


# --- today, and a workout that runs past midnight ------------------------------------------


def test_a_workout_that_runs_past_midnight_stays_one_workout(signed_in, user, catalog):
    evening = stored(user, catalog, at(1, 23, 40), at(1, 23, 55), exercises=[("bench-press", 2)])

    saved = save(
        signed_in,
        [sets(catalog, "bench-press", (10, 60), (10, 60), (8, 60))],
        session_id=evening.id, date=day(1).isoformat(),
    )

    db.session.expire_all()
    session = TrainingSession.query.one()
    assert saved["id"] == session.id and session.exercises[0].sets_done == 3
    assert saved["date"] == day(1).isoformat() and saved["is_today"] is False
    assert hard_sets(signed_in, 1) > 0 and hard_sets(signed_in, 0) == 0


def test_a_save_repeated_after_midnight_stays_on_the_day_it_started(signed_in, catalog):
    """The answer was lost before midnight: the next try knows neither the id nor the day."""
    first = save(signed_in, [sets(catalog, "bench-press", (10, 60))], client_key=KEY)
    session = db.session.get(TrainingSession, first["id"])
    session.started_at, session.finished_at = at(1, 23, 50), at(1, 23, 55)
    db.session.commit()

    again = save(signed_in, [sets(catalog, "bench-press", (10, 60), (8, 60))], client_key=KEY)

    assert (again["id"], again["date"], again["is_today"]) == (first["id"], day(1).isoformat(), False)
    assert TrainingSession.query.count() == 1
    assert hard_sets(signed_in, 1) > 0 and hard_sets(signed_in, 0) == 0


def test_a_save_says_which_day_it_went_to(signed_in, catalog):
    saved = save(signed_in, [sets(catalog, "bench-press", (10, 60))])

    assert saved["date"] == day(0).isoformat() and saved["is_today"] is True
    assert signed_in.get("/api/training/sessions/today").get_json()["session"]["date"] == day(0).isoformat()


def test_naming_today_is_the_ordinary_save(signed_in, user, catalog):
    today = day(0).isoformat()
    first = save(signed_in, [sets(catalog, "bench-press", (10, 60))], date=today)
    again = save(signed_in, [sets(catalog, "squat", (5, 100))], session_id=first["id"], date=today)
    assert again["id"] == first["id"] and TrainingSession.query.count() == 1

    # Today's workout deleted elsewhere: the sets in hand must not be lost.
    save(signed_in, [], session_id=first["id"], date=today)
    assert save(signed_in, [sets(catalog, "squat", (5, 100))], session_id=first["id"], date=today)["id"]
    assert TrainingSession.query.count() == 1


# --- the history and the page of a day count the same sets ----------------------------------


def test_the_history_counts_the_sets_as_they_were_logged(signed_in, user, catalog):
    """An easy set weighs less in the training model, but it is still one set."""
    stored(user, catalog, at(3, 9))
    save(
        signed_in,
        [sets(catalog, "bench-press", *[(10, 40)] * 4, rpe=5), sets(catalog, "plank", (30, 0), (45, 0), rpe=5)],
        date=day(3).isoformat(),
    )

    assert hard_sets(signed_in, 3) < 8
    assert in_history(signed_in, 3)["sets"] == on_the_page(signed_in, 3) == 9
    assert in_history(signed_in, 0)["sets"] == 0


def test_a_day_of_stretching_is_in_the_history(signed_in, catalog):
    """Stretching puts no load on the muscles in the model, so its hard sets are 0."""
    save(signed_in, [sets(catalog, "cat-cow", (10, 0), (12, 0))], date=day(3).isoformat())

    assert hard_sets(signed_in, 3) == 0
    assert in_history(signed_in, 3)["sets"] == on_the_page(signed_in, 3) == 2


def test_an_exercise_saved_without_its_sets_counts_as_one(signed_in, catalog):
    """The page shows it as one set to correct, so the day must be there to open."""
    save(signed_in, [{"exercise": {"id": catalog["bench-press"]}}], date=day(3).isoformat())

    assert workouts(signed_in, 3)[0]["exercises"][0]["set_entries"] == []
    assert in_history(signed_in, 3)["sets"] == 1


def test_a_workout_past_midnight_is_in_the_history_on_the_day_it_started(signed_in, user, catalog):
    stored(user, catalog, at(3, 23, 30), at(2, 0, 20))

    assert (on_the_page(signed_in, 3), on_the_page(signed_in, 2)) == (3, 0)
    started, ended = in_history(signed_in, 3), in_history(signed_in, 2)
    assert (started["sets"], ended["sets"]) == (3, 0)
    assert started["hard_sets"] > 0 and started["intensity_percent"] > 0
    assert ended["hard_sets"] == 0 and ended["intensity_percent"] == 0


# --- what a changed day moves ------------------------------------------------------------


def test_a_wrong_record_goes_away_with_the_correction(signed_in, user, catalog):
    def history():
        body = signed_in.get(f"/api/training/exercises/{catalog['bench-press']}/history").get_json()
        return body["best"], [item["date"] for item in body["days"]]

    old = save(signed_in, [sets(catalog, "bench-press", (5, 800))], date=day(6).isoformat())
    assert history() == ({"reps": 5, "load": 800.0}, [day(6).isoformat()])

    save(signed_in, [sets(catalog, "bench-press", (5, 80))], session_id=old["id"], date=day(6).isoformat())
    assert history() == ({"reps": 5, "load": 80.0}, [day(6).isoformat()])


def test_the_plan_mark_survives_a_correction_and_leaves_with_the_workout(signed_in, user, catalog):
    plan = TrainingPlan(user_id=user.id, name="Week", is_active=True, days={})
    db.session.add(plan)
    db.session.commit()
    done = stored(user, catalog, at(1, 12), plan_id=plan.id, plan_day="mon", plan_date=day(1))

    def marked():
        db.session.expire_all()
        week = plan_service.week_status(plan, day(1))["days"]
        return next(item["completed"] for item in week if item["date"] == day(1).isoformat())

    save(signed_in, [sets(catalog, "squat", (5, 100))], session_id=done.id, date=day(1).isoformat())
    assert marked() is True

    save(signed_in, [], session_id=done.id, date=day(1).isoformat())
    assert marked() is False


def test_the_daily_score_sees_a_past_workout(signed_in, user, catalog):
    def training(ago):
        return next(item for item in aggregator.get_heatmap(user.id)["days"] if item["date"] == day(ago).isoformat())["training"]

    save(signed_in, [sets(catalog, "bench-press", *[(10, 60)] * 4)], date=day(3).isoformat())
    logged = training(3)
    assert (logged["completed"], logged["exercise_count"], logged["duration"]) == (True, 1, 0)

    timed = stored(user, catalog, at(2, 18), at(2, 18) + HOUR)
    save(signed_in, [sets(catalog, "bench-press", (10, 60))], session_id=timed.id, date=day(2).isoformat())
    assert training(2)["duration"] == 60


# --- the saved recovery days --------------------------------------------------------------


def snapshot(user, ago, sleep=90, habits=50, training=100, energy=80, penalty=3):
    db.session.add(DailyRecoverySnapshot(
        user_id=user.id, date=day(ago), sleep_score=sleep, habit_score=habits, training_score=training,
        energy_score=energy, recovery_score=int(sleep * 0.45 + training * 0.25 + habits * 0.20) - penalty,
    ))


def recovery(user):
    db.session.expire_all()
    rows = DailyRecoverySnapshot.query.filter_by(user_id=user.id).order_by(DailyRecoverySnapshot.date.desc())
    return {(clock.today() - row.date).days: row for row in rows}


def test_saved_recovery_days_follow_a_past_workout(signed_in, user, catalog):
    for ago in range(1, 13):
        snapshot(user, ago)
    db.session.commit()
    before = {ago: (row.training_score, row.recovery_score) for ago, row in recovery(user).items()}
    workout = [sets(catalog, slug, *[(10, 60)] * 4) for slug in ("bench-press", "squat", "lat-pulldown", "lunges")]

    saved = save(signed_in, workout, date=day(10).isoformat())

    after = recovery(user)
    for ago in range(3, 11):
        row = after[ago]
        assert row.training_score == TrainingModelService.training_readiness_score(user, day(ago))
        assert row.recovery_score == int(90 * 0.45 + row.training_score * 0.25 + 50 * 0.20) - 3
        assert (row.sleep_score, row.habit_score, row.energy_score) == (90, 50, 80)
    assert after[10].training_score < 90 and after[10].recovery_score < before[10][1]
    for ago in (1, 2, 11, 12):
        assert (after[ago].training_score, after[ago].recovery_score) == before[ago]

    save(signed_in, [], session_id=saved["id"], date=day(10).isoformat())
    assert {ago: (row.training_score, row.recovery_score) for ago, row in recovery(user).items()} == before


def test_a_past_workout_reaches_todays_saved_recovery(signed_in, user, catalog):
    snapshot(user, 0)
    db.session.commit()

    save(signed_in, [sets(catalog, "bench-press", *[(10, 60)] * 6)], date=day(1).isoformat())

    assert recovery(user)[0].training_score < 100


def night(user, ago, hours):
    woke = dt.datetime.combine(day(ago), dt.time(7), tzinfo=clock.app_timezone())
    db.session.add(SleepEntry(
        user_id=user.id, sleep_start=woke - hours * HOUR, sleep_end=woke, duration_minutes=hours * 60
    ))
    db.session.commit()


def todays(user):
    row = recovery(user)[0]
    return row.training_score, row.recovery_score


def made_anew(user):
    """Today's scores as a ticked habit or a logged night leaves them."""
    SnapshotService().generate_snapshot(user.id)
    return todays(user)


def test_todays_saved_recovery_follows_todays_workout(signed_in, user, catalog):
    night(user, 0, hours=7)
    rested = made_anew(user)
    heavy = [sets(catalog, slug, *[(10, 60)] * 5) for slug in ("bench-press", "squat", "lat-pulldown")]

    saved = save(signed_in, heavy)
    tired = todays(user)
    assert tired == made_anew(user)

    save(signed_in, [sets(catalog, "bench-press", *[(10, 60)] * 2)], session_id=saved["id"])
    corrected = todays(user)
    assert corrected == made_anew(user)
    assert all(low < middle < high for low, middle, high in zip(tired, corrected, rested))

    save(signed_in, [], session_id=saved["id"])
    assert todays(user) == rested


def test_todays_score_takes_off_the_sleep_debt_of_the_moment(signed_in, user, catalog):
    night(user, 0, hours=8)
    made_anew(user)
    night(user, 1, hours=4)  # filled in later, which leaves today's saved score as it was

    save(signed_in, [sets(catalog, "bench-press", *[(10, 60)] * 5)])

    assert todays(user) == made_anew(user)


def test_a_workout_alone_does_not_start_a_recovery_day(signed_in, user, catalog):
    save(signed_in, [sets(catalog, "bench-press", (10, 60))])

    assert recovery(user) == {}


def test_a_recovery_score_stays_between_0_and_100(signed_in, user, catalog):
    snapshot(user, 5, sleep=0, habits=0, penalty=25)
    snapshot(user, 4, sleep=100, habits=100, training=10, penalty=-33)
    db.session.commit()
    assert [recovery(user)[ago].recovery_score for ago in (5, 4)] == [0, 100]

    save(signed_in, [sets(catalog, "bench-press", *[(10, 60)] * 10)], date=day(5).isoformat())

    assert [recovery(user)[ago].recovery_score for ago in (5, 4)] == [0, 100]


def test_another_users_recovery_is_left_alone(signed_in, user, catalog):
    stranger = User(username="other", email="other@example.com", password=generate_password_hash("password123"))
    db.session.add(stranger)
    db.session.flush()
    snapshot(stranger, 3)
    db.session.commit()

    save(signed_in, [sets(catalog, "bench-press", *[(10, 60)] * 6)], date=day(3).isoformat())

    assert recovery(stranger)[3].training_score == 100
