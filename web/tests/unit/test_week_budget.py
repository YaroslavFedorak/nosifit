import datetime as dt
from zoneinfo import ZoneInfo

import pytest

from backend.app.extensions import db
from backend.app.models import Meal, MealItem
from backend.app.models.user_profile import UserProfile
from backend.app.services.nutrition import budget_service
from backend.app.services.nutrition.budget_service import week_plan
from backend.app.utils import clock

MONDAY = dt.date(2024, 5, 6)
GOALS = {"calories": 2000, "protein": 150, "fat": 60, "carbs": 200, "fiber": 30, "available": True, "source": "current"}


@pytest.fixture
def friday(monkeypatch):
    monkeypatch.setattr(clock, "now", lambda: dt.datetime(2024, 5, 10, 12, 0, tzinfo=ZoneInfo("Europe/Kyiv")))
    monkeypatch.setattr(budget_service, "get_goals", lambda user_id: dict(GOALS))
    monkeypatch.setattr(budget_service, "goals_timeline", lambda user_id, start, end: [])


@pytest.fixture
def signed_in(client, user):
    profile = UserProfile.query.filter_by(user_id=user.id).first() or UserProfile(user_id=user.id, training_location="home")
    db.session.add(profile)
    db.session.commit()
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


def eat(user, offset, kcal):
    meal = Meal(user_id=user.id, date=MONDAY + dt.timedelta(days=offset), name="x", category="lunch", total_calories=kcal)
    db.session.add(meal)
    db.session.flush()
    db.session.add(MealItem(meal_id=meal.id, name="x", calories=kcal, protein=0, fat=0, carbs=0))
    db.session.commit()


def test_even_and_bigger_days_keep_the_weeks_total():
    assert week_plan([2000] * 7, []) == [2000] * 7
    assert week_plan([2000] * 7, [5]) == [1850] * 5 + [2900, 1850]
    assert week_plan([2000] * 7, [5, 6]) == [1850] * 5 + [2375, 2375]
    assert sum(week_plan([2000] * 7, [5, 6])) == 14000


def test_no_day_is_split_below_the_floor():
    assert week_plan([1250] * 7, [6]) == [1200] * 6 + [1550]
    assert week_plan([1200] * 7, [6]) == [1200] * 7


def test_the_budget_requires_signing_in(client):
    assert client.get("/api/nutrition/budget").status_code == 401


def test_no_targets_means_no_budget(signed_in, monkeypatch):
    monkeypatch.setattr(budget_service, "get_goals", lambda user_id: {"calories": 0, "available": False})
    assert signed_in.get("/api/nutrition/budget").get_json() == {"available": False, "big_days": []}


def test_earlier_days_move_todays_share(signed_in, user, friday):
    eat(user, 0, 2600)
    eat(user, 1, 2000)
    eat(user, 3, 2000)
    eat(user, 4, 500)

    budget = signed_in.get("/api/nutrition/budget").get_json()

    assert budget["from"] == "2024-05-06" and budget["to"] == "2024-05-12"
    assert budget["total"] == 14000 and budget["eaten"] == 7100
    # Wednesday has no entries and counts as its plan: 14000 - 8600 - 500.
    assert budget["left"] == 4900 and budget["unknown_days"] == 1
    assert budget["today"] == {"date": "2024-05-10", "plan": 2000, "target": 1800, "eaten": 500}
    assert [day["eaten"] for day in budget["days"]] == [2600, 2000, None, 2000, 500, None, None]


def test_todays_share_stays_near_its_plan(signed_in, user, friday):
    eat(user, 0, 6000)
    assert signed_in.get("/api/nutrition/budget").get_json()["today"]["target"] == 1600


def test_todays_share_never_goes_below_the_floor(signed_in, user, friday, monkeypatch):
    monkeypatch.setattr(budget_service, "get_goals", lambda user_id: {**GOALS, "calories": 1400})
    eat(user, 0, 5000)
    assert signed_in.get("/api/nutrition/budget").get_json()["today"]["target"] == 1200


def test_bigger_days_are_saved_and_used(signed_in, friday):
    response = signed_in.post("/profile/onboarding", json={"big_days": [6, 5, 5]})
    assert response.status_code == 200
    assert response.get_json()["account"]["profile"]["big_days"] == [5, 6]

    budget = signed_in.get("/api/nutrition/budget").get_json()
    assert budget["big_days"] == [5, 6]
    assert [day["plan"] for day in budget["days"]] == [1850] * 5 + [2375, 2375]

    assert signed_in.post("/profile/onboarding", json={"big_days": []}).get_json()["account"]["profile"]["big_days"] == []


@pytest.mark.parametrize("big_days", [[7], [-1], "5", [True], [1.0], [0, 1, 2, 3, 4, 5, 6], None])
def test_bad_bigger_days_are_refused(signed_in, big_days):
    assert signed_in.post("/profile/onboarding", json={"big_days": big_days}).status_code == 400
