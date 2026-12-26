"""Saves that must not lose data: repeated requests, poisoned rows, partial writes."""

import datetime as dt
from concurrent.futures import ThreadPoolExecutor

import pytest
from flask import g
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models import Dish, Meal, MealItem, Product, ProductName, User
from backend.app.models.nutrition.user_water import UserWater
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.saved_request import SavedRequest
from backend.app.models.sport_activity import SportActivity
from backend.app.models.training_session import SessionExercise, TrainingSession
from backend.app.models.user_profile import UserProfile
from backend.app.services.nutrition import meal_service
from backend.app.services.training import plan_service
from backend.app.services.training.session_service import TrainingSessionService
from backend.app.training.exercises.catalog import load_exercise_catalog
from backend.app.training.models.exercise import Exercise
from backend.app.training.models.training_plan import TrainingPlan
from backend.app.utils import clock


@pytest.fixture
def signed_in(client, user):
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


@pytest.fixture
def catalog(app):
    for item in load_exercise_catalog():
        db.session.add(Exercise(**item))
    db.session.commit()
    return {row.slug: row for row in Exercise.query.all()}


def own_product(user, name="Soup", grams_per_unit=1.0, default_unit="g"):
    product = Product(
        owner_user_id=user.id,
        source="user",
        normalized_name=name.lower(),
        category="other",
        kcal_per_100g=100,
        protein_per_100g=1,
        fat_per_100g=1,
        carbs_per_100g=1,
        liquid_ml_per_100g=0,
        default_unit=default_unit,
        grams_per_unit=grams_per_unit,
        is_active=True,
    )
    db.session.add(product)
    db.session.flush()
    db.session.add(ProductName(product_id=product.id, locale="en", name=name, normalized_name=name.lower()))
    db.session.commit()
    return product


def in_threads(app, client, calls):
    """Run ``calls`` at once on one signed-in browser session, as gunicorn's threads would."""
    cookie = client.get_cookie("session").value

    def run(call):
        other = app.test_client()
        other.set_cookie("session", cookie)
        return call(other).status_code

    with ThreadPoolExecutor(max_workers=len(calls)) as pool:
        return list(pool.map(run, calls))


# --- water ---------------------------------------------------------------------------------


def test_quick_water_taps_all_count(app, signed_in):
    statuses = in_threads(
        app,
        signed_in,
        [lambda client: client.post("/api/nutrition/water", json={"amount": 0.25})] * 8,
    )

    assert statuses == [200] * 8
    db.session.rollback()
    assert db.session.query(UserWater).one().amount == pytest.approx(2.0)


@pytest.mark.parametrize("amount", ["NaN", "nan", "Infinity", "-Infinity", True, None, [1], {"a": 1}, 10**400])
def test_water_amount_must_be_a_real_number(signed_in, amount):
    assert signed_in.post("/api/nutrition/water", json={"amount": 0.5}).status_code == 200

    response = signed_in.post("/api/nutrition/water", json={"amount": amount})

    assert response.status_code == 400
    assert response.get_json()["code"] == "invalid_water"
    # "NaN" used to pass the range check and reset the day's water to zero.
    assert signed_in.get("/api/nutrition/water").get_json()["amount"] == pytest.approx(0.5)


def test_water_correction_stops_at_zero_and_keeps_rounding(signed_in):
    signed_in.post("/api/nutrition/water", json={"amount": 0.1})
    signed_in.post("/api/nutrition/water", json={"amount": 0.2})
    assert db.session.query(UserWater).one().amount == pytest.approx(0.3)

    signed_in.post("/api/nutrition/water", json={"amount": -5})
    db.session.expire_all()
    assert db.session.query(UserWater).one().amount == 0.0


def test_first_water_of_a_day_can_be_a_correction(signed_in):
    response = signed_in.post("/api/nutrition/water", json={"amount": -0.5})

    assert response.status_code == 200
    assert response.get_json()["amount"] == 0.0


# --- weight --------------------------------------------------------------------------------


def test_repeated_weight_requests_keep_one_row(app, signed_in, user):
    user_id = user.id
    statuses = in_threads(
        app,
        signed_in,
        [lambda client: client.post("/api/nutrition/weight", json={"weight": 80.5})] * 6,
    )

    assert statuses == [200] * 6
    db.session.rollback()
    assert db.session.query(UserWeight).filter_by(user_id=user_id).one().weight == 80.5


def test_todays_weight_stays_current_when_past_days_are_saved_with_it(app, signed_in, user):
    user_id = user.id
    yesterday = (clock.today() - dt.timedelta(days=1)).isoformat()
    today = [lambda client: client.post("/api/nutrition/weight", json={"weight": 78})]
    past = [lambda client: client.post("/api/nutrition/weight", json={"weight": 95, "date": yesterday})]

    assert in_threads(app, signed_in, (today + past) * 4) == [200] * 8

    db.session.rollback()
    assert db.session.query(UserWeight).filter_by(user_id=user_id).count() == 2
    assert db.session.query(UserProfile).filter_by(user_id=user_id).one().weight == 78


# --- dishes --------------------------------------------------------------------------------


def test_dish_over_the_entry_limit_is_rejected_before_it_is_stored(signed_in, user):
    """100 pieces of a 500 g product pass the per-unit limit but are 50 kg.

    Such a dish used to be stored, then break every later read of the list.
    """
    product = own_product(user, grams_per_unit=500, default_unit="pcs")

    response = signed_in.post(
        "/api/nutrition/dishes",
        json={"name": "Big", "items": [{"product_id": product.id, "amount": 100, "unit": "pcs"}]},
    )

    assert response.status_code == 400
    assert response.get_json()["code"] == "invalid_entry"
    assert Dish.query.count() == 0
    assert signed_in.get("/api/nutrition/dishes").status_code == 200


def test_editing_a_product_cannot_break_the_dishes_that_use_it(signed_in, user):
    product = own_product(user, grams_per_unit=50, default_unit="pcs")
    dish = signed_in.post(
        "/api/nutrition/dishes",
        json={"name": "Stew", "items": [{"product_id": product.id, "amount": 100, "unit": "pcs"}]},
    ).get_json()

    edited = signed_in.patch(f"/api/nutrition/products/{product.id}", json={"grams_per_unit": 500})
    assert edited.status_code == 200

    listed = signed_in.get("/api/nutrition/dishes")
    assert listed.status_code == 200
    assert [item["id"] for item in listed.get_json()["dishes"]] == [dish["id"]]
    assert signed_in.get(f"/api/nutrition/dishes/{dish['id']}").status_code == 200

    # Logging it as saved is what the limit is for: no 50 kg entry.
    logged = signed_in.post("/api/nutrition/log", json={"category": "lunch", "dish_id": dish["id"]})
    assert logged.status_code == 400
    assert logged.get_json()["code"] == "invalid_entry"
    assert MealItem.query.count() == 0


# --- copying yesterday -----------------------------------------------------------------------


def test_copy_yesterday_is_all_or_nothing(signed_in, user, monkeypatch):
    yesterday = clock.today() - dt.timedelta(days=1)
    for category in ("breakfast", "lunch"):
        meal = Meal(user_id=user.id, date=yesterday, name=category, category=category)
        db.session.add(meal)
        db.session.flush()
        db.session.add(MealItem(meal_id=meal.id, name="Rice", calories=100, protein=1, fat=1, carbs=1))
    db.session.commit()

    real = meal_service.recalc_meal_totals
    calls = []

    def fail_on_second(meal):
        calls.append(meal)
        if len(calls) == 2:
            raise RuntimeError("database went away")
        real(meal)

    monkeypatch.setattr(meal_service, "recalc_meal_totals", fail_on_second)
    assert signed_in.post("/api/nutrition/copy-yesterday").status_code == 500
    db.session.rollback()
    assert Meal.query.filter_by(user_id=user.id, date=clock.today()).count() == 0

    monkeypatch.setattr(meal_service, "recalc_meal_totals", real)
    response = signed_in.post("/api/nutrition/copy-yesterday")
    assert response.get_json() == {"status": "ok", "copied": 2}
    copies = Meal.query.filter_by(user_id=user.id, date=clock.today()).all()
    assert sorted(meal.total_calories for meal in copies) == [100, 100]


# --- workouts ------------------------------------------------------------------------------


def workout_item(exercise, **values):
    return {"exercise": {"id": exercise.id}, **values}


def save_workout(client, items, **body):
    return client.post("/api/training/sessions/complete", json={"exercises": items, **body})


def test_a_failed_workout_save_leaves_nothing_behind(signed_in, user, catalog, monkeypatch):
    def fail(*args, **kwargs):
        raise RuntimeError("database went away")

    monkeypatch.setattr(TrainingSessionService, "_store_summary", staticmethod(fail))
    response = save_workout(signed_in, [workout_item(catalog["bench-press"], sets=3, reps=10, load=60)])

    assert response.status_code == 500
    db.session.rollback()
    assert TrainingSession.query.count() == 0
    assert SessionExercise.query.count() == 0


def test_a_failed_save_over_todays_session_keeps_it(signed_in, user, catalog, monkeypatch):
    bench = catalog["bench-press"]
    first = save_workout(signed_in, [workout_item(bench, sets=3, reps=10, load=60)]).get_json()

    def fail(*args, **kwargs):
        raise RuntimeError("database went away")

    monkeypatch.setattr(TrainingSessionService, "_store_summary", staticmethod(fail))
    plank = workout_item(catalog["plank"], sets=2, duration_sec=30)
    response = save_workout(signed_in, [plank], session_id=first["id"])

    assert response.status_code == 500
    db.session.rollback()
    db.session.expire_all()
    rows = SessionExercise.query.filter_by(session_id=first["id"]).all()
    assert [row.exercise_id for row in rows] == [bench.id]


KEY = "5f0c9b7e2d4a4f1c8e6b3a9d7c5e1f20"


def stored_exercises():
    db.session.rollback()
    return [row.exercise_id for row in SessionExercise.query.order_by(SessionExercise.id)]


def test_a_new_workout_sent_again_under_its_key_is_updated(signed_in, catalog):
    """The first answer was lost on the way, so the client still has no id to send."""
    bench = workout_item(catalog["bench-press"], sets=3, reps=10, load=60)
    plank = workout_item(catalog["plank"], sets=2, duration_sec=30)

    first = save_workout(signed_in, [bench], client_key=KEY).get_json()
    again = save_workout(signed_in, [bench, plank], client_key=KEY).get_json()

    assert again["id"] == first["id"]
    assert TrainingSession.query.count() == 1
    assert stored_exercises() == [catalog["bench-press"].id, catalog["plank"].id]


def test_another_key_or_another_user_is_another_workout(app, signed_in, catalog):
    db.session.add(User(username="other", email="other@example.com", password=generate_password_hash("password123")))
    db.session.commit()
    bench = workout_item(catalog["bench-press"], sets=3, reps=10, load=60)

    save_workout(signed_in, [bench], client_key=KEY)
    save_workout(signed_in, [bench], client_key="a-second-key")
    g.pop("_login_user", None)
    stranger = app.test_client()
    stranger.post("/auth/login", data={"email": "other@example.com", "password": "password123"})
    save_workout(stranger, [bench], client_key=KEY)

    first, second, third = [row.user_id for row in TrainingSession.query.order_by(TrainingSession.id)]
    assert first == second != third
    assert len(stored_exercises()) == 3


def test_parallel_saves_of_a_new_workout_make_one(app, signed_in, catalog):
    """The next try can arrive while the server is still busy with the first one."""
    items = [workout_item(catalog[slug], sets=3, reps=10, load=20) for slug in ("bench-press", "squat")]

    statuses = in_threads(app, signed_in, [lambda client: save_workout(client, items, client_key=KEY)] * 6)

    assert statuses == [200] * 6
    assert len(stored_exercises()) == 2
    assert TrainingSession.query.count() == 1


def test_parallel_saves_over_a_workout_keep_each_exercise_once(app, signed_in, catalog):
    items = [workout_item(catalog[slug], sets=3, reps=10, load=20) for slug in ("bench-press", "squat")]
    saved = save_workout(signed_in, items).get_json()

    statuses = in_threads(app, signed_in, [lambda client: save_workout(client, items, session_id=saved["id"])] * 6)

    assert statuses == [200] * 6
    assert len(stored_exercises()) == 2


def test_a_workout_deleted_elsewhere_is_saved_again_only_once(signed_in, catalog):
    bench = workout_item(catalog["bench-press"], sets=3, reps=10, load=60)

    first = save_workout(signed_in, [bench], session_id=999999, client_key=KEY).get_json()
    again = save_workout(signed_in, [bench], session_id=999999, client_key=KEY).get_json()

    assert again["id"] == first["id"]
    assert len(stored_exercises()) == 1


def test_an_empty_save_under_a_key_deletes_its_workout(signed_in, catalog):
    bench = workout_item(catalog["bench-press"], sets=3, reps=10, load=60)
    save_workout(signed_in, [bench], client_key=KEY)

    assert save_workout(signed_in, [], client_key=KEY).get_json()["deleted"] is True
    assert TrainingSession.query.count() == 0

    assert save_workout(signed_in, [bench], client_key=KEY).get_json()["id"] is not None
    assert TrainingSession.query.count() == 1


@pytest.mark.parametrize(
    "key", ["", "short", "x" * 65, "has a space", "new-line-at-the-end\n", "тренування", 1234567890, ["12345678"], True]
)
def test_a_malformed_client_key_is_rejected(signed_in, catalog, key):
    bench = workout_item(catalog["bench-press"], sets=3, reps=10, load=60)

    response = save_workout(signed_in, [bench], client_key=key)

    assert (response.status_code, response.get_json()["error"]) == (400, "invalid_input")
    assert TrainingSession.query.count() == 0


def test_finishing_stores_the_muscle_sets(signed_in, user, catalog):
    saved = save_workout(signed_in, [workout_item(catalog["bench-press"], sets=3, reps=10, load=60)]).get_json()

    session = db.session.get(TrainingSession, saved["id"])
    assert session.status == "finished"
    assert session.muscle_loads["chest"] > 0


def test_an_exercise_listed_twice_keeps_all_its_sets(signed_in, user, catalog):
    bench = catalog["bench-press"]
    saved = save_workout(
        signed_in,
        [
            workout_item(bench, set_entries=[{"reps": 10, "load": 60}, {"reps": 8, "load": 70}]),
            workout_item(bench, set_entries=[{"reps": 6, "load": 80}], rpe=9),
        ],
    )

    assert saved.status_code == 200
    row = SessionExercise.query.filter_by(exercise_id=bench.id).one()
    assert [entry["reps"] for entry in row.set_entries] == [10, 8, 6]
    assert row.sets_done == 3
    assert row.rpe == 9


def test_an_exercise_listed_twice_without_per_set_values_adds_up_sets(signed_in, user, catalog):
    bench = catalog["bench-press"]
    save_workout(
        signed_in,
        [workout_item(bench, sets=3, reps=10, load=60), workout_item(bench, sets=2, reps=10, load=60)],
    )

    assert SessionExercise.query.filter_by(exercise_id=bench.id).one().sets_done == 5


def test_sets_measured_the_wrong_way_are_rejected(signed_in, catalog):
    response = save_workout(
        signed_in, [workout_item(catalog["plank"], set_entries=[{"reps": 10, "load": 0}])]
    )
    assert response.status_code == 400

    response = save_workout(
        signed_in, [workout_item(catalog["bench-press"], set_entries=[{"duration_sec": 30, "load": 10}])]
    )
    assert response.status_code == 400


def test_rir_null_does_not_erase_a_logged_rpe(signed_in, catalog):
    save_workout(
        signed_in, [workout_item(catalog["bench-press"], sets=3, reps=10, load=60, rpe=7.5, rir=None)]
    )

    assert SessionExercise.query.one().rpe == 7.5


def test_rir_alone_still_sets_or_clears_the_rating(signed_in, catalog):
    bench = catalog["bench-press"]
    saved = save_workout(signed_in, [workout_item(bench, sets=3, reps=10, load=60, rir=2)]).get_json()
    assert SessionExercise.query.one().rpe == 8.0

    save_workout(signed_in, [workout_item(bench, sets=3, reps=10, load=60, rir=None)], session_id=saved["id"])
    db.session.expire_all()
    assert SessionExercise.query.one().rpe is None


def test_saving_a_workout_runs_the_same_queries_for_any_number_of_exercises(signed_in, user, catalog):
    """Saving recomputed the session figures three times and committed per exercise."""
    from sqlalchemy import event

    slugs = sorted(catalog)
    few = [workout_item(catalog[slug], sets=3, reps=10, load=20) for slug in slugs[:2]]
    many = [workout_item(catalog[slug], sets=3, reps=10, load=20) for slug in slugs[:10]]
    save_workout(signed_in, few)  # fills the catalog cache

    def count(items):
        statements = []

        def before(conn, cursor, statement, *args):
            statements.append(statement)

        event.listen(db.engine, "before_cursor_execute", before)
        try:
            assert save_workout(signed_in, items).status_code == 200
        finally:
            event.remove(db.engine, "before_cursor_execute", before)
        return len(statements)

    few_count, many_count = count(few), count(many)
    assert many_count == few_count
    assert many_count <= 22


# --- plans ---------------------------------------------------------------------------------


@pytest.mark.parametrize("days", [{}, None, {"mon": ["not", "a", "day"]}, {"mon": {"exercises": ["x"]}}])
@pytest.mark.parametrize("path", ["/api/training/today", "/api/training/today-session"])
def test_todays_workout_survives_an_odd_stored_plan(signed_in, user, path, days):
    db.session.add(TrainingPlan(user_id=user.id, name="Old", is_active=True, days=days))
    db.session.commit()

    response = signed_in.get(path)

    assert response.status_code == 200
    assert response.get_json()["exercises"] == []


def test_todays_workout_reads_a_plan_with_bare_day_lists(signed_in, user, catalog):
    key = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"][clock.today().weekday()]
    bench = catalog["bench-press"]
    db.session.add(
        TrainingPlan(
            user_id=user.id,
            name="Old",
            is_active=True,
            days={key: [{"exercise": {"id": bench.id}, "sets": 4, "reps": "8"}]},
        )
    )
    db.session.commit()

    exercises = signed_in.get("/api/training/today-session").get_json()["exercises"]

    assert [(item["exercise"]["id"], item["sets"]) for item in exercises] == [(bench.id, 4)]


# --- Adding the same thing twice ------------------------------------------------


def adding_saves(user):
    """Every save that adds something: (path, body, how much of it is stored)."""
    product = own_product(user)
    meal = Meal(user_id=user.id, date=clock.today() - dt.timedelta(days=1), name="lunch", category="lunch")
    db.session.add(meal)
    db.session.commit()

    def today_meals():
        return Meal.query.filter_by(user_id=user.id, date=clock.today(), category="lunch").count()

    return {
        "food": (
            "/api/nutrition/log",
            {"category": "breakfast", "items": [{"product_id": product.id, "amount": 100, "unit": "g"}]},
            lambda: MealItem.query.count(),
        ),
        "water": ("/api/nutrition/water", {"amount": 0.25}, lambda: sum(row.amount for row in UserWater.query) / 0.25),
        "copy": ("/api/nutrition/copy-yesterday", {}, today_meals),
        "sport": ("/api/sports/activities", {"sport": "run", "duration_min": 30}, lambda: SportActivity.query.count()),
        "plan": ("/api/training/plans", {"name": "Week", "is_active": True, "days": {}}, lambda: TrainingPlan.query.count()),
    }


def stored(count):
    db.session.rollback()
    db.session.expire_all()
    return count()


SAVES = ["food", "water", "copy", "sport", "plan"]


@pytest.mark.parametrize("save", SAVES)
def test_a_save_sent_again_under_its_key_is_stored_once(signed_in, user, save):
    path, body, count = adding_saves(user)[save]

    first = signed_in.post(path, json={**body, "client_key": KEY})
    again = signed_in.post(path, json={**body, "client_key": KEY})

    assert first.status_code == again.status_code < 300
    assert again.get_json() == first.get_json()
    assert stored(count) == 1


@pytest.mark.parametrize("save", SAVES)
def test_another_key_or_no_key_is_another_save(signed_in, user, save):
    path, body, count = adding_saves(user)[save]

    for key in ({"client_key": KEY}, {"client_key": "a-second-key"}, {}, {}):
        assert signed_in.post(path, json={**body, **key}).status_code < 300

    assert stored(count) == 4


@pytest.mark.parametrize("save", SAVES)
def test_a_malformed_key_stores_nothing(signed_in, user, save):
    path, body, count = adding_saves(user)[save]

    assert signed_in.post(path, json={**body, "client_key": "short"}).status_code == 400
    assert stored(count) == 0


@pytest.mark.parametrize("save", SAVES)
def test_parallel_repeats_are_stored_once(app, signed_in, user, save):
    path, body, count = adding_saves(user)[save]

    statuses = in_threads(app, signed_in, [lambda client: client.post(path, json={**body, "client_key": KEY})] * 6)

    assert all(status < 300 for status in statuses)
    assert stored(count) == 1


def test_a_failed_save_does_not_use_up_its_key(signed_in, user, monkeypatch):
    path, body, count = adding_saves(user)["copy"]
    with monkeypatch.context() as patch:
        patch.setattr(meal_service, "_copy_meal", lambda meal: 1 / 0)
        with pytest.raises(ZeroDivisionError):
            meal_service.copy_yesterday_service(user.id, KEY)
    db.session.rollback()

    assert signed_in.post(path, json={**body, "client_key": KEY}).status_code == 200
    assert stored(count) == 1


def test_the_last_allowed_plan_can_be_sent_again(signed_in, user, monkeypatch):
    monkeypatch.setattr(plan_service, "MAX_PLANS_PER_USER", 1)
    body = {"name": "Week", "client_key": KEY}

    first = signed_in.post("/api/training/plans", json=body)
    again = signed_in.post("/api/training/plans", json=body)
    more = signed_in.post("/api/training/plans", json={"name": "Week"})

    assert (first.status_code, again.get_json()["id"]) == (200, first.get_json()["id"])
    assert (more.status_code, more.get_json()["error"]) == (400, "too_many_plans")


def test_old_keys_are_cleared(signed_in, user):
    path, body, _count = adding_saves(user)["sport"]
    signed_in.post(path, json={**body, "client_key": KEY})
    SavedRequest.query.update({"created_at": dt.datetime.utcnow() - dt.timedelta(days=2)})
    db.session.commit()

    signed_in.post(path, json={**body, "client_key": "a-second-key"})

    assert [row.client_key for row in SavedRequest.query] == ["a-second-key"]
