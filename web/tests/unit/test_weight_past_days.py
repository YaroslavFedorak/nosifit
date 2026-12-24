"""Weighings of past days: logging, correcting and deleting them, and the current weight they give."""
import datetime as dt
from zoneinfo import ZoneInfo

import pytest
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models import User, UserProfile, UserWeight
from backend.app.models.nutrition.goal_history import NutritionGoalHistory
from backend.app.utils import clock

KYIV = ZoneInfo("Europe/Kyiv")
TODAY = dt.date(2024, 5, 10)
WEIGHT = "/api/nutrition/weight"


def day(ago):
    return (TODAY - dt.timedelta(days=ago)).isoformat()


@pytest.fixture
def signed_in(client, user, monkeypatch):
    """An account that is two years old and has never been weighed."""
    monkeypatch.setattr(clock, "now", lambda: dt.datetime(2024, 5, 10, 12, 0, tzinfo=KYIV))
    user.created_at = dt.datetime(2022, 5, 1, 9, 0)
    db.session.add(UserProfile(user_id=user.id, training_location="home", weight=80, height=180, age=30,
                               gender="male", activity="moderate", goal="maintenance"))
    db.session.commit()
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


def weigh(client, kg, ago=None):
    response = client.post(WEIGHT, json={"weight": kg} if ago is None else {"weight": kg, "date": day(ago)})
    assert response.status_code == 200, response.get_json()
    return response.get_json()


def remove(client, ago):
    response = client.delete(f"{WEIGHT}/{day(ago)}")
    assert response.status_code == 200, response.get_json()


def history(user):
    db.session.expire_all()
    rows = UserWeight.query.filter_by(user_id=user.id).order_by(UserWeight.date).all()
    return [(row.date.isoformat(), row.weight) for row in rows]


def current(user):
    db.session.expire_all()
    return UserProfile.query.filter_by(user_id=user.id).one().weight


# --- logging a day ---------------------------------------------------------


def test_a_weighing_is_recorded_on_the_day_it_was_made(signed_in, user):
    saved = weigh(signed_in, 79.4, ago=3)

    assert saved["date"] == day(3) and saved["weight"] == 79.4
    assert history(user) == [(day(3), 79.4)]


def test_without_a_date_the_weighing_is_todays(signed_in, user):
    assert weigh(signed_in, 79)["date"] == day(0)
    assert history(user) == [(day(0), 79)]


def test_an_older_weighing_leaves_the_current_weight_alone(signed_in, user):
    weigh(signed_in, 78)
    water = signed_in.get("/api/nutrition/water").get_json()["recommended"]
    goal = signed_in.get("/api/nutrition/day").get_json()["kcal_goal"]

    weigh(signed_in, 95, ago=1)

    assert current(user) == 78
    info = signed_in.get(WEIGHT).get_json()
    assert (info["weight"], info["bmi"]) == (78, 24.1)
    assert signed_in.get("/api/nutrition/water").get_json()["recommended"] == water
    assert signed_in.get("/api/nutrition/day").get_json()["kcal_goal"] == goal


def test_a_past_weighing_newer_than_the_others_becomes_the_current_weight(signed_in, user):
    weigh(signed_in, 82, ago=10)
    weigh(signed_in, 81, ago=2)

    assert history(user) == [(day(10), 82), (day(2), 81)]
    assert current(user) == 81


@pytest.mark.parametrize("ago, ok", [(-1, False), (0, True), (365, True), (366, False)])
def test_a_day_can_be_filled_in_for_a_year_back_but_not_ahead(signed_in, user, ago, ok):
    response = signed_in.post(WEIGHT, json={"weight": 80, "date": day(ago)})

    assert response.status_code == (200 if ok else 400)
    assert history(user) == ([(day(ago), 80)] if ok else [])
    if not ok:
        assert response.get_json()["code"] == "invalid_date"


@pytest.mark.parametrize("bad", ["yesterday", "2024-13-01", ["2024-05-01"]])
def test_a_malformed_date_is_refused(signed_in, user, bad):
    response = signed_in.post(WEIGHT, json={"weight": 80, "date": bad})

    assert response.status_code == 400 and response.get_json()["code"] == "invalid_date"
    assert history(user) == []


# --- correcting a day ------------------------------------------------------


def test_correcting_the_newest_weighing_moves_the_goals_from_today(signed_in, user):
    weigh(signed_in, 97, ago=1)

    weigh(signed_in, 79, ago=1)

    assert history(user) == [(day(1), 79)]
    assert current(user) == 79
    latest = NutritionGoalHistory.query.order_by(NutritionGoalHistory.effective_from.desc()).first()
    assert latest.effective_from == TODAY
    assert latest.calories == signed_in.get("/api/nutrition/day").get_json()["kcal_goal"]


def test_correcting_an_older_weighing_changes_that_day_only(signed_in, user):
    weigh(signed_in, 90, ago=5)
    weigh(signed_in, 80)

    weigh(signed_in, 81, ago=5)

    assert history(user) == [(day(5), 81), (day(0), 80)]
    assert current(user) == 80


def test_a_weighing_older_than_a_year_can_still_be_corrected_and_deleted(signed_in, user):
    db.session.add(UserWeight(user_id=user.id, date=TODAY - dt.timedelta(days=500), weight=100))
    db.session.commit()

    weigh(signed_in, 99, ago=500)
    assert history(user) == [(day(500), 99)]

    remove(signed_in, 500)
    assert history(user) == []


# --- deleting a day --------------------------------------------------------


def test_deleting_the_newest_weighing_brings_back_the_one_before(signed_in, user):
    weigh(signed_in, 80, ago=7)
    weigh(signed_in, 97)

    remove(signed_in, 0)

    assert history(user) == [(day(7), 80)]
    assert current(user) == 80
    assert signed_in.get(WEIGHT).get_json()["weight"] == 80


def test_deleting_an_older_weighing_leaves_the_current_weight_alone(signed_in, user):
    weigh(signed_in, 97, ago=7)
    weigh(signed_in, 80)

    remove(signed_in, 7)

    assert history(user) == [(day(0), 80)]
    assert current(user) == 80


def test_without_any_weighing_left_the_weight_is_unknown(signed_in, user):
    weigh(signed_in, 97)

    remove(signed_in, 0)

    assert current(user) is None
    assert signed_in.get(WEIGHT).get_json()["weight"] is None


def test_a_weight_typed_in_the_profile_outlives_the_deleted_weighings(signed_in, user):
    """Before 0.18 the profile form changed the weight without a weighing."""
    weigh(signed_in, 97)
    UserProfile.query.filter_by(user_id=user.id).one().weight = 82
    db.session.commit()

    remove(signed_in, 0)

    assert current(user) == 82


def test_deleting_a_day_without_a_weighing_is_not_found(signed_in, user):
    weigh(signed_in, 80)

    response = signed_in.delete(f"{WEIGHT}/{day(1)}")

    assert response.status_code == 404 and response.get_json()["code"] == "weight_not_found"
    assert history(user) == [(day(0), 80)]


def test_deleting_a_malformed_day_is_refused(signed_in):
    response = signed_in.delete(f"{WEIGHT}/yesterday")

    assert response.status_code == 400 and response.get_json()["code"] == "invalid_date"


def test_another_users_weighing_is_out_of_reach(signed_in, user):
    other = User(username="other", email="other@example.com", password=generate_password_hash("password123"))
    db.session.add(other)
    db.session.flush()
    db.session.add(UserWeight(user_id=other.id, date=TODAY, weight=60))
    db.session.commit()

    assert signed_in.delete(f"{WEIGHT}/{day(0)}").get_json()["code"] == "weight_not_found"
    weigh(signed_in, 80)

    assert history(other) == [(day(0), 60)]


# --- the weight given at sign-up and in the profile ------------------------


def test_weighings_from_before_the_account_do_not_replace_the_sign_up_weight(signed_in, user):
    user.created_at = dt.datetime(2024, 5, 9, 9, 0)
    db.session.commit()

    weigh(signed_in, 95, ago=200)
    weigh(signed_in, 90, ago=100)
    assert current(user) == 80

    weigh(signed_in, 79)
    assert current(user) == 79


def test_an_account_without_a_weight_takes_the_newest_weighing_however_old(signed_in, user):
    user.created_at = dt.datetime(2024, 5, 9, 9, 0)
    UserProfile.query.filter_by(user_id=user.id).one().weight = None
    db.session.commit()

    weigh(signed_in, 97, ago=30)
    assert current(user) == 97

    weigh(signed_in, 79, ago=30)
    assert current(user) == 79


def save_profile(client, **values):
    """Send the profile form; a field given as None is left out of it."""
    fields = {"username": "testuser", "age": "30", "height": "180", "weight": "80", "gender": "male",
              "activity": "moderate", "goal": "maintenance", **values}
    sent = {name: value for name, value in fields.items() if value is not None}
    response = client.post("/profile/update_full", data=sent, headers={"Accept": "application/json"})
    assert response.status_code == 200, response.get_json()


def test_a_weight_changed_in_the_profile_is_todays_weighing(signed_in, user):
    weigh(signed_in, 80, ago=2)

    save_profile(signed_in, weight="78.5")

    assert history(user) == [(day(2), 80), (day(0), 78.5)]
    assert current(user) == 78.5


@pytest.mark.parametrize("weight, kept", [("80", 80), ("", None)])
def test_a_profile_saved_without_a_new_weight_records_no_weighing(signed_in, user, weight, kept):
    save_profile(signed_in, weight=weight, height="181")

    assert history(user) == []
    assert current(user) == kept


def test_a_profile_form_that_leaves_the_weight_out_keeps_the_weighing(signed_in, user):
    """The interface leaves out a weight nobody changed: the form may be older than the weighing."""
    weigh(signed_in, 78)

    save_profile(signed_in, weight=None, age="31")

    assert history(user) == [(day(0), 78)]
    assert current(user) == 78
