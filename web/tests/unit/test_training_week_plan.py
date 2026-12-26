"""Weekly training plan: manual editing, completion, generation.

The builder tests need no database: they feed the real exercise catalog to the
pure planner. The API tests cover ownership, validation, completion history,
and the equipment and injuries generation reads.
"""

import datetime as dt

import pytest
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models.injury import Injury
from backend.app.models.recovery.daily_recovery_snapshot import DailyRecoverySnapshot
from backend.app.models.training_session import SessionExercise, TrainingSession
from backend.app.models.user import User
from backend.app.models.user_injury import UserInjury
from backend.app.services.training import plan_builder, plan_days, plan_service
from backend.app.utils import clock
from backend.app.services.training.model import injuries
from backend.app.services.training.model.context import TrainingContext
from backend.app.services.training.model.records import ExerciseInfo
from backend.app.training.exercises.catalog import load_exercise_catalog
from backend.app.training.models.exercise import Exercise
from backend.app.training.models.training_plan import TrainingPlan

WEDNESDAY = dt.date(2026, 10, 14)


# --- the planner (pure) -------------------------------------------------------------


@pytest.fixture(scope="module")
def catalog():
    rows = {}
    for item in load_exercise_catalog():
        info = ExerciseInfo.from_mapping({**item, "id": item["slug"]})
        rows[info.id] = info
    return rows


def build(catalog, owned=(), **context):
    days = context.pop("training_days", None)
    settings = context.pop("day_settings", None)
    return plan_builder.build_week(
        TrainingContext(**context), catalog, training_days=days, day_settings=settings, owned_equipment=owned
    )


def test_only_the_selected_days_are_trained_the_rest_is_rest(catalog):
    week = build(catalog, training_days=["tue", "sat"], goal="hypertrophy", experience="intermediate")

    assert list(week.days) == ["tue", "sat"]
    assert week.rest_days == ["mon", "wed", "thu", "fri", "sun"]
    assert all(day.exercises for day in week.days.values())


def test_without_selected_days_the_weekly_frequency_decides(catalog):
    week = build(catalog, workouts_per_week=4)

    assert list(week.days) == ["mon", "tue", "thu", "fri"]
    assert week.split == "upper_lower"


def test_seven_training_days_leave_no_rest_day_and_are_refused(catalog):
    with pytest.raises(Exception, match="rest day"):
        build(catalog, training_days=list(plan_days.WEEKDAYS))
    with pytest.raises(Exception, match="unknown day"):
        build(catalog, training_days=["mon", "funday"])


def test_the_same_input_gives_the_same_plan(catalog):
    first = build(catalog, workouts_per_week=5, goal="hypertrophy", experience="advanced").to_payload()
    second = build(catalog, workouts_per_week=5, goal="hypertrophy", experience="advanced").to_payload()

    assert first == second


@pytest.mark.parametrize("location, equipment, allowed", [
    ("outdoors", ["bar", "barbell", "dumbbells"], {"bar"}),  # a barbell does not go to the park
    ("home", ["dumbbells", "bench"], {"dumbbells", "bench"}),
    ("home", [], set()),
    ("gym", None, None),
])
def test_exercises_never_need_equipment_the_day_does_not_have(catalog, location, equipment, allowed):
    week = build(
        catalog,
        training_days=["mon", "wed", "fri"],
        day_settings={d: {"location": location, "equipment": equipment} for d in ("mon", "wed", "fri")},
        goal="hypertrophy",
        experience="intermediate",
    )

    for day in week.days.values():
        assert day.location == location
        for item in day.exercises:
            needed = set(item.exercise.equipment) - {"bodyweight"}
            if allowed is not None:
                assert needed <= allowed, (item.exercise.slug, needed)


def test_day_labels_are_the_ones_the_interface_translates(catalog):
    labels = {"push", "pull", "legs", "upper", "lower", "full_body"}

    for days in (1, 2, 3, 4, 5, 6):
        week = build(catalog, workouts_per_week=days)
        assert {day.label for day in week.days.values()} <= labels


def test_a_location_is_not_the_same_as_equipment(catalog):
    owned = ["dumbbells", "bench", "barbell"]
    week = build(
        catalog,
        owned=owned,
        training_days=["mon", "tue", "thu"],
        day_settings={"mon": {"location": "home"}, "tue": {"location": "outdoors"}, "thu": {"location": "gym"}},
        goal="hypertrophy",
        experience="intermediate",
    )

    assert set(week.days["mon"].equipment) == set(owned)  # what is owned is available at home
    assert set(week.days["tue"].equipment) <= plan_days.OUTDOOR_EQUIPMENT  # but not outdoors
    assert week.days["thu"].equipment is None  # a gym is not restricted


@pytest.mark.parametrize("goal", ["maintenance", "general_fitness", "strength", "hypertrophy"])
@pytest.mark.parametrize("experience", ["beginner", "advanced"])
@pytest.mark.parametrize("days", [1, 3, 4, 6])
def test_no_variant_repeats_in_a_day_no_exercise_more_than_twice_and_no_padding(catalog, goal, experience, days):
    week = build(catalog, goal=goal, experience=experience, workouts_per_week=days)
    groups = plan_builder.load_variant_groups()
    used = {}

    for day in week.days.values():
        assert len(day.exercises) <= plan_builder.DAY_EXERCISE_LIMIT[experience]
        seen = [groups[i.exercise.slug] for i in day.exercises if i.exercise.slug in groups]
        assert len(seen) == len(set(seen))  # one deadlift, one curl, one row ... per day
        for item in day.exercises:
            used[item.exercise.slug] = used.get(item.exercise.slug, 0) + 1

    assert max(used.values(), default=0) <= plan_builder.MAX_WEEKLY_REPEATS
    for row in week.coverage.values():
        assert row["planned"] <= row["upper"] * 1.3  # no muscle is overloaded

    assert {n["code"] for n in week.notes if n["code"] == "volume_high"} == (
        {"volume_high"} if any(r["planned"] > r["upper"] for r in week.coverage.values()) else set()
    )


def test_what_cannot_be_covered_is_reported_not_padded(catalog):
    week = build(catalog, available_equipment=frozenset({"bodyweight"}), workouts_per_week=3, goal="hypertrophy",
                 experience="intermediate")

    for day in week.days.values():
        for item in day.exercises:
            assert set(item.exercise.equipment) <= {"bodyweight"}
    notes = {n["code"]: n for n in week.notes}
    assert "lats" in notes["split_skips"]["muscles"] or "lats" in notes["volume_short"]["muscles"]


def test_back_to_back_days_do_not_train_the_same_muscles_when_the_split_allows(catalog):
    week = build(catalog, training_days=["mon", "tue", "thu", "fri"], goal="hypertrophy", experience="intermediate")

    assert week.days["mon"].label != week.days["tue"].label
    assert week.days["thu"].label != week.days["fri"].label
    assert not [n for n in week.notes if n["code"] == "back_to_back"]


def test_full_body_on_consecutive_days_is_flagged(catalog):
    week = build(catalog, training_days=["mon", "tue", "wed"], goal="general_fitness", experience="beginner")

    assert {n["code"] for n in week.notes} >= {"back_to_back"}


def test_the_library_holds_only_known_exercises_and_variant_groups_stay_inside_it(catalog):
    library = plan_builder.load_library()
    slugs = {info.slug for info in catalog.values()}

    assert library <= slugs
    assert set(plan_builder.load_variant_groups()) <= library


# --- the API -------------------------------------------------------------------------


@pytest.fixture
def signed_in(client, user):
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


@pytest.fixture
def library(app):
    for item in load_exercise_catalog():
        db.session.add(Exercise(**item))
    db.session.commit()
    return {row.slug: row for row in Exercise.query.all()}


@pytest.fixture
def today(monkeypatch):
    noon = dt.datetime.combine(WEDNESDAY, dt.time(12), tzinfo=clock.app_timezone())
    monkeypatch.setattr(clock, "now", lambda: noon)
    return WEDNESDAY


def entry(exercise, sets=3, reps="8-12"):
    return {"exercise": {"id": exercise.id}, "sets": sets, "reps": reps}


def make_plan(client, exercises, **extra):
    days = {"mon": {"exercises": exercises}, "wed": {"exercises": exercises}, "fri": {"exercises": exercises}}
    response = client.post("/api/training/plans", json={"name": "Week", "is_active": True, "days": days, **extra})
    assert response.status_code == 200, response.get_json()
    return response.get_json()


def other_user(email="other@example.com"):
    other = User(username="other", email=email, password=generate_password_hash("password123"))
    db.session.add(other)
    db.session.commit()
    return other


def test_manual_plan_keeps_location_equipment_and_exercise_order(signed_in, library):
    squat, bench = library["barbell-back-squat"], library["bench-press"]
    plan = signed_in.post("/api/training/plans", json={
        "name": "Mine",
        "days": {
            "mon": {"location": "gym", "equipment": ["barbell", "bench"], "exercises": [entry(bench), entry(squat)]},
            "tue": {"exercises": []},
        },
    }).get_json()

    stored = signed_in.get("/api/training/plans").get_json()[0]["days"]
    assert [e["exercise"]["id"] for e in stored["mon"]["exercises"]] == [bench.id, squat.id]
    assert stored["mon"]["location"] == "gym"
    assert stored["mon"]["equipment"] == ["barbell", "bench"]
    assert stored["tue"] == {"exercises": []}
    assert plan["id"] == signed_in.get("/api/training/plans").get_json()[0]["id"]


@pytest.mark.parametrize("day", [
    {"location": "moon", "exercises": []},
    {"location": "gym", "equipment": ["flux-capacitor"], "exercises": []},
    {"equipment": "barbell", "exercises": []},
])
def test_location_and_equipment_are_validated(signed_in, day):
    response = signed_in.post("/api/training/plans", json={"name": "x", "days": {"mon": day}})

    assert response.status_code == 400
    assert response.get_json()["code"] == "invalid_input"


def test_an_exercise_needing_missing_equipment_is_rejected_for_that_day(signed_in, library):
    response = signed_in.post("/api/training/plans", json={
        "name": "x",
        "days": {"mon": {"location": "outdoors", "equipment": ["bar"], "exercises": [entry(library["bench-press"])]}},
    })

    assert response.status_code == 400
    assert "barbell" in response.get_json()["message"]

    ok = signed_in.post("/api/training/plans", json={
        "name": "x",
        "days": {"mon": {"location": "outdoors", "equipment": ["bar"], "exercises": [entry(library["pull-ups"])]}},
    })
    assert ok.status_code == 200


def test_editing_a_plan_without_days_or_with_some_days_keeps_the_others(signed_in, library):
    plan = make_plan(signed_in, [entry(library["push-ups"])])

    renamed = signed_in.put(f"/api/training/plans/{plan['id']}", json={"name": "Renamed"}).get_json()
    assert set(renamed["days"]) == {"mon", "wed", "fri"}

    changed = signed_in.put(
        f"/api/training/plans/{plan['id']}", json={"days": {"mon": {"exercises": []}}}
    ).get_json()
    assert changed["days"]["mon"]["exercises"] == []
    assert len(changed["days"]["wed"]["exercises"]) == 1
    assert len(changed["days"]["fri"]["exercises"]) == 1


def test_other_users_plans_are_invisible_for_edit_week_and_completion(signed_in, library):
    stranger = other_user()
    foreign = TrainingPlan(user_id=stranger.id, name="Theirs", days={"mon": {"exercises": []}})
    db.session.add(foreign)
    db.session.commit()

    assert signed_in.put(f"/api/training/plans/{foreign.id}", json={"name": "x"}).status_code == 404
    assert signed_in.get(f"/api/training/plans/{foreign.id}/week").status_code == 404
    assert signed_in.post(f"/api/training/plans/{foreign.id}/days/mon/complete").status_code == 404
    assert TrainingSession.query.count() == 0


def test_week_overview_marks_rest_days_and_completion(signed_in, library, today):
    plan = make_plan(signed_in, [entry(library["push-ups"])], is_active=True)

    week = signed_in.get(f"/api/training/plans/{plan['id']}/week").get_json()
    by_day = {d["key"]: d for d in week["days"]}

    assert week["week_start"] == "2026-10-12"
    assert [d["key"] for d in week["days"]] == list(plan_days.WEEKDAYS)
    assert by_day["tue"]["rest"] is True and by_day["mon"]["rest"] is False
    assert by_day["wed"]["is_today"] is True
    assert not any(d["completed"] for d in week["days"])


def test_completing_a_day_twice_creates_one_session(signed_in, library, today):
    plan = make_plan(signed_in, [entry(library["push-ups"]), entry(library["plank"], reps=None)])

    first = signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete")
    second = signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete")

    assert first.status_code == second.status_code == 200
    assert first.get_json()["already_completed"] is False
    assert second.get_json()["already_completed"] is True
    assert first.get_json()["session_id"] == second.get_json()["session_id"]
    sessions = TrainingSession.query.all()
    assert len(sessions) == 1
    assert (sessions[0].plan_id, sessions[0].plan_day, sessions[0].plan_date) == (plan["id"], "wed", WEDNESDAY)
    assert sessions[0].status == "finished"
    assert {r.exercise_id for r in sessions[0].exercises} == {library["push-ups"].id, library["plank"].id}
    week = {d["key"]: d for d in signed_in.get(f"/api/training/plans/{plan['id']}/week").get_json()["days"]}
    assert week["wed"]["completed"] is True and week["mon"]["completed"] is False


def test_editing_or_deleting_the_plan_keeps_the_completion_history(signed_in, library, today):
    plan = make_plan(signed_in, [entry(library["push-ups"])])
    done = signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete").get_json()

    signed_in.put(f"/api/training/plans/{plan['id']}", json={"days": {"wed": {"exercises": [entry(library["squat"])]}}})
    session = db.session.get(TrainingSession, done["session_id"])
    assert [r.exercise_id for r in session.exercises] == [library["push-ups"].id]  # what was done stays
    week = {d["key"]: d for d in signed_in.get(f"/api/training/plans/{plan['id']}/week").get_json()["days"]}
    assert week["wed"]["completed"] is True

    again = signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete").get_json()
    assert again["already_completed"] is True and TrainingSession.query.count() == 1

    signed_in.delete(f"/api/training/plans/{plan['id']}")
    db.session.expire_all()
    kept = db.session.get(TrainingSession, done["session_id"])
    assert kept is not None and kept.plan_id is None and kept.plan_date == WEDNESDAY


def test_rest_days_and_future_days_cannot_be_completed_past_days_count_for_their_date(signed_in, library, today):
    plan = make_plan(signed_in, [entry(library["push-ups"])])

    rest = signed_in.post(f"/api/training/plans/{plan['id']}/days/tue/complete")
    future = signed_in.post(f"/api/training/plans/{plan['id']}/days/fri/complete")
    past = signed_in.post(f"/api/training/plans/{plan['id']}/days/mon/complete")

    assert (rest.status_code, rest.get_json()["code"]) == (409, "rest_day")
    assert (future.status_code, future.get_json()["code"]) == (409, "day_in_future")
    assert past.status_code == 200 and past.get_json()["date"] == "2026-10-12"
    session = db.session.get(TrainingSession, past.get_json()["session_id"])
    assert session.finished_at.date() == dt.date(2026, 10, 12)  # counts on Monday, not on the day it was ticked
    assert signed_in.post(f"/api/training/plans/{plan['id']}/days/nope/complete").status_code == 404


@pytest.mark.parametrize("done, reached", [("wed", ["wed"]), ("mon", ["mon", "tue", "wed"])])
def test_a_completed_day_reaches_the_saved_recovery(signed_in, user, library, today, done, reached):
    monday = plan_service.week_start(today)
    dates = {key: monday + dt.timedelta(days=index) for index, key in enumerate(("mon", "tue", "wed"))}
    db.session.add_all(
        DailyRecoverySnapshot(
            user_id=user.id, date=date, sleep_score=0, habit_score=0, energy_score=0, training_score=100, recovery_score=25
        )
        for date in dates.values()
    )
    db.session.commit()
    plan = make_plan(signed_in, [entry(library["bench-press"], sets=5)])

    assert signed_in.post(f"/api/training/plans/{plan['id']}/days/{done}/complete").status_code == 200

    db.session.expire_all()
    lower = {row.date for row in DailyRecoverySnapshot.query if row.training_score < 100 and row.recovery_score < 25}
    assert [key for key, date in dates.items() if date in lower] == reached


def test_the_unique_index_stops_a_second_session_for_one_plan_date(signed_in, library, today):
    plan = make_plan(signed_in, [entry(library["push-ups"])])
    signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete")

    db.session.add(TrainingSession(user_id=plan["user_id"], plan_id=plan["id"], plan_day="wed", plan_date=WEDNESDAY))
    with pytest.raises(Exception):
        db.session.commit()
    db.session.rollback()


# --- Generation ------------------------------------------------------------------------


def test_generation_needs_a_signed_in_user(client, library):
    response = client.post("/api/training/plans/generate", json={})

    assert response.status_code == 401


def test_generation_returns_an_editable_unsaved_draft(signed_in, library):
    before = TrainingPlan.query.count()
    response = signed_in.post("/api/training/plans/generate", json={
        "training_days": ["tue", "thu", "sat"],
        "days": {"tue": {"location": "gym"}, "thu": {"location": "home", "equipment": ["dumbbells", "bench"]},
                 "sat": {"location": "outdoors", "equipment": ["bar", "barbell"]}},
    })

    assert response.status_code == 200
    draft = response.get_json()
    assert TrainingPlan.query.count() == before  # a draft: nothing is saved until the user saves it
    assert set(draft["days"]) == {"tue", "thu", "sat"}
    assert draft["rest_days"] == ["mon", "wed", "fri", "sun"]
    assert draft["days"]["thu"]["equipment"] == ["bench", "dumbbells"]
    assert draft["days"]["sat"]["equipment"] == ["bar"]  # the barbell is not for the park
    assert draft["explanation"]["tue"]["label"] and draft["injuries"] == []
    for key in ("thu", "sat"):
        allowed = set(draft["days"][key]["equipment"]) | {"bodyweight"}
        for item in draft["days"][key]["exercises"]:
            assert set(Exercise.query.get(item["exercise"]["id"]).equipment) <= allowed

    saved = signed_in.post("/api/training/plans", json={"name": "Generated", "days": draft["days"]})
    assert saved.status_code == 200  # the draft is accepted as it is, and can be edited first
    assert saved.get_json()["days"]["sat"]["equipment"] == ["bar"]


@pytest.mark.parametrize("count", [2, 3, 6])
def test_generation_takes_a_number_of_days_as_the_app_sends_it(signed_in, library, count):
    response = signed_in.post("/api/training/plans/generate", json={"training_days": count})
    spread = list(plan_builder.default_training_days(count))
    same = signed_in.post("/api/training/plans/generate", json={"training_days": spread})

    assert len(spread) == count
    assert response.status_code == 200
    assert response.get_json() == same.get_json()


@pytest.mark.parametrize("count", [0, 7, True, 2.5])
def test_generation_refuses_a_number_of_days_outside_the_week(signed_in, library, count):
    assert signed_in.post("/api/training/plans/generate", json={"training_days": count}).status_code == 400


def test_generation_rejects_bad_input(signed_in, library):
    assert signed_in.post("/api/training/plans/generate", json={"training_days": ["mon", "xyz"]}).status_code == 400
    assert signed_in.post("/api/training/plans/generate", json={"training_days": list(plan_days.WEEKDAYS)}).status_code == 400
    assert signed_in.post("/api/training/plans/generate", json={"days": {"mon": "gym"}}).status_code == 400


def _gym_draft(client):
    days = {key: {"location": "gym"} for key in ("mon", "wed", "fri", "sat")}
    return client.post("/api/training/plans/generate", json={"training_days": list(days), "days": days}).get_json()


def _planned(draft):
    return {item["exercise"]["id"] for day in draft["days"].values() for item in day["exercises"]}


def _strains_knee(exercise_id):
    return injuries.strains(ExerciseInfo.from_mapping(Exercise.query.get(exercise_id).to_dict()), ["knee"])


def test_a_sore_knee_keeps_knee_work_out_of_the_plan(signed_in, library):
    assert any(_strains_knee(i) for i in _planned(_gym_draft(signed_in)))

    assert signed_in.put("/api/training/setup", json={"equipment": [], "injuries": ["knee"]}).status_code == 200
    draft = _gym_draft(signed_in)

    assert draft["injuries"] == ["knee"]
    planned = _planned(draft)
    assert planned
    for exercise_id in planned:
        exercise = Exercise.query.get(exercise_id)
        assert not _strains_knee(exercise_id), exercise.slug
        assert exercise.movement_pattern not in ("squat", "lunge", "jump", "locomotion"), exercise.slug
        assert "quads" not in exercise.muscles_primary, exercise.slug


@pytest.mark.parametrize(
    ("slug", "area", "spared"),
    [
        ("squat", "knee", True),
        ("box-jump", "ankle", True),
        ("overhead-press", "shoulder", True),
        ("lat-pulldown", "shoulder", True),
        ("barbell-row", "lower_back", True),
        ("leg-press", "lower_back", True),
        ("glute-bridge-hold", "knee", False),
        ("bicep-curl", "knee", False),
        ("leg-curl", "elbow", False),
        ("seated-row", "lower_back", False),
        ("cat-cow", "lower_back", False),
    ],
)
def test_injury_rules_on_the_catalog(catalog, slug, area, spared):
    assert injuries.strains(catalog[slug], [area]) is spared


def test_a_legacy_free_text_injury_named_after_an_area_counts(signed_in, library, user):
    knee = Injury(name="Knee")
    db.session.add(knee)
    db.session.commit()
    db.session.add(UserInjury(user_id=user.id, injury_id=knee.id))
    db.session.commit()

    assert _gym_draft(signed_in)["injuries"] == ["knee"]
    assert signed_in.get("/api/training/setup").get_json()["injuries"] == ["knee"]


def test_setup_saves_equipment_and_injuries_and_home_days_use_them(signed_in, library):
    empty = signed_in.get("/api/training/setup").get_json()
    assert empty["equipment"] == [] and empty["injuries"] == []
    assert "dumbbells" in empty["options"]["equipment"] and "bodyweight" not in empty["options"]["equipment"]
    assert empty["options"]["injuries"][0] == "neck"

    saved = signed_in.put("/api/training/setup", json={"equipment": ["dumbbells", "bench", "dumbbells"], "injuries": ["wrist", "neck"]})
    assert saved.status_code == 200
    assert saved.get_json()["equipment"] == ["bench", "dumbbells"]
    assert saved.get_json()["injuries"] == ["neck", "wrist"]

    days = {"tue": {"location": "home"}, "thu": {"location": "home"}}
    draft = signed_in.post("/api/training/plans/generate", json={"training_days": list(days), "days": days}).get_json()
    for exercise_id in _planned(draft):
        assert set(Exercise.query.get(exercise_id).equipment) <= {"bodyweight", "bench", "dumbbells"}

    cleared = signed_in.put("/api/training/setup", json={"equipment": [], "injuries": []}).get_json()
    assert cleared["equipment"] == [] and cleared["injuries"] == []


@pytest.mark.parametrize(
    "body",
    [
        {"equipment": ["spaceship"]},
        {"equipment": "dumbbells"},
        {"injuries": ["heart"]},
        {"injuries": [1]},
        {"injuries": "knee"},
    ],
)
def test_setup_refuses_unknown_values_and_changes_nothing(signed_in, library, body):
    signed_in.put("/api/training/setup", json={"equipment": ["band"], "injuries": ["knee"]})

    assert signed_in.put("/api/training/setup", json=body).status_code == 400
    kept = signed_in.get("/api/training/setup").get_json()
    assert kept["equipment"] == ["band"] and kept["injuries"] == ["knee"]


def test_setup_needs_a_signed_in_user(client):
    assert client.get("/api/training/setup").status_code == 401
    assert client.put("/api/training/setup", json={}).status_code == 401


def test_a_user_with_no_equipment_and_no_gym_gets_bodyweight_exercises_only(signed_in, library):
    draft = signed_in.post("/api/training/plans/generate", json={"training_days": ["mon", "thu"]}).get_json()

    for day in draft["days"].values():
        for item in day["exercises"]:
            assert set(Exercise.query.get(item["exercise"]["id"]).equipment) <= {"bodyweight"}


def test_completed_session_feeds_the_training_model(signed_in, library, today):
    plan = make_plan(signed_in, [entry(library["bench-press"], sets=4, reps="8")])
    signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete")
    signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete")

    session = TrainingSession.query.one()
    row = SessionExercise.query.filter_by(session_id=session.id).one()
    assert (row.sets_done, row.reps_done) == (4, "8")
    assert session.muscle_loads  # the model sees the workout like any logged session


# --- final checks ---------------------------------------------------------------------


@pytest.mark.parametrize("equipment", [None, frozenset({"bodyweight"}), frozenset({"bodyweight", "dumbbells", "bench"})])
@pytest.mark.parametrize("goal, experience", [("general_fitness", "beginner"), ("hypertrophy", "intermediate"),
                                              ("strength", "advanced")])
@pytest.mark.parametrize("days", [2, 3, 4, 5, 6])
def test_no_planned_day_is_empty_or_a_single_exercise_and_coverage_is_the_final_week(
    catalog, days, goal, experience, equipment
):
    week = build(catalog, available_equipment=equipment, workouts_per_week=days, goal=goal, experience=experience)

    for key, day in week.days.items():
        assert len(day.exercises) >= plan_builder.MIN_WORKOUT_EXERCISES, key
    assert set(week.rest_days) == set(plan_days.WEEKDAYS) - set(week.days)
    dropped = {n["day"] for n in week.notes if n["code"] == "no_exercises"}
    assert dropped.isdisjoint(week.days) and dropped <= set(week.rest_days)

    planned = {}
    for day in week.days.values():
        for item in day.exercises:
            per_set = plan_builder.set_stimulus(sum(item.target_rir) / 2.0)
            for muscle, weight in plan_builder.contribution_weights(item.exercise).items():
                planned[muscle] = planned.get(muscle, 0) + item.sets * per_set * weight
    assert {m: round(v, 1) for m, v in planned.items() if v > 0 and m in week.coverage} == {
        m: row["planned"] for m, row in week.coverage.items()
    }


def test_a_home_day_uses_the_equipment_the_context_allows(catalog):
    week = build(catalog, available_equipment=frozenset({"bodyweight", "dumbbells", "bench"}),
                 training_days=["mon", "thu"], goal="hypertrophy", experience="intermediate")

    assert all(day.location == "home" and set(day.equipment) == {"bench", "dumbbells"} for day in week.days.values())
    assert any("dumbbells" in item.exercise.equipment for day in week.days.values() for item in day.exercises)


def test_the_dashboard_editor_sends_bare_lists_and_gets_the_same_equipment_rules(signed_in, library):
    plan = signed_in.post("/api/training/plans", json={
        "name": "x",
        "days": {"mon": {"location": "outdoors", "equipment": ["bar"], "exercises": [entry(library["pull-ups"])]}},
    }).get_json()

    refused = signed_in.put(f"/api/training/plans/{plan['id']}", json={"days": {"mon": [entry(library["bench-press"])]}})
    accepted = signed_in.put(f"/api/training/plans/{plan['id']}", json={"days": {"mon": [entry(library["chin-up"])]}})

    assert refused.status_code == 400 and "barbell" in refused.get_json()["message"]
    assert accepted.status_code == 200
    day = accepted.get_json()["days"]["mon"]
    assert (day["location"], day["equipment"]) == ("outdoors", ["bar"])  # a bare list leaves them alone
    cleared = signed_in.put(f"/api/training/plans/{plan['id']}", json={
        "days": {"mon": {"exercises": [entry(library["bench-press"])], "location": None, "equipment": None}}
    })
    assert cleared.status_code == 200 and "equipment" not in cleared.get_json()["days"]["mon"]


def test_the_plan_calendar_follows_the_application_clock_not_utc(signed_in, library, monkeypatch):
    # 00:30 on Wednesday in the application zone is still Tuesday in UTC.
    moment = dt.datetime.combine(WEDNESDAY, dt.time(0, 30), tzinfo=clock.app_timezone())
    monkeypatch.setattr(clock, "now", lambda: moment)
    plan = make_plan(signed_in, [entry(library["push-ups"])])

    week = signed_in.get(f"/api/training/plans/{plan['id']}/week").get_json()
    done = signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete")

    assert week["today"] == WEDNESDAY.isoformat() and week["days"][2]["is_today"] is True
    assert done.status_code == 200 and done.get_json()["date"] == WEDNESDAY.isoformat()


def test_a_lost_race_to_complete_a_day_returns_the_winner(signed_in, library, today, monkeypatch):
    plan = make_plan(signed_in, [entry(library["push-ups"])])
    first = signed_in.post(f"/api/training/plans/{plan['id']}/days/wed/complete").get_json()
    rows = SessionExercise.query.count()

    real = plan_service.TrainingSession

    class Query:
        calls = 0

        def filter_by(self, **kwargs):
            self.kwargs = kwargs
            return self

        def first(self):
            Query.calls += 1  # the first look finds nothing: another request is about to insert
            return None if Query.calls == 1 else real.query.filter_by(**self.kwargs).first()

        def one(self):
            return real.query.filter_by(**self.kwargs).one()

    class Racing:
        query = Query()

        def __new__(cls, **kwargs):
            return real(**kwargs)

    monkeypatch.setattr(plan_service, "TrainingSession", Racing)
    stored = db.session.get(TrainingPlan, plan["id"])
    session, created = plan_service.complete_day(stored, "wed", WEDNESDAY, dt.datetime.utcnow())

    assert created is False and session.id == first["session_id"]
    assert real.query.count() == 1
    assert SessionExercise.query.count() == rows
