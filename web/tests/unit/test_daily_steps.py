import datetime as dt

import pytest

from backend.app.extensions import db
from backend.app.models.daily_steps import DailySteps
from backend.app.models.user_profile import UserProfile
from backend.app.services.account_service import delete_user_account
from backend.app.utils import clock


@pytest.fixture
def signed_in(client, user):
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


def _day(offset=0):
    return (clock.today() + dt.timedelta(days=offset)).isoformat()


def _local(offset):
    # For parametrize ids, built before any app exists; offsets stay clear of time-zone edges.
    return (dt.date.today() + dt.timedelta(days=offset)).isoformat()


def _set(client, steps, offset=0):
    return client.put(f"/api/steps/{_day(offset)}", json={"steps": steps})


def test_steps_require_signing_in(client):
    assert client.get("/api/steps").status_code == 401
    assert _set(client, 5000).status_code == 401


def test_set_update_and_read_a_week(signed_in, user):
    profile = UserProfile.query.filter_by(user_id=user.id).first() or UserProfile(user_id=user.id)
    profile.steps_goal = 8000
    db.session.add(profile)
    db.session.commit()

    assert _set(signed_in, 6000).get_json() == {"date": _day(), "steps": 6000}
    assert _set(signed_in, 9000).status_code == 200
    assert _set(signed_in, 12000, offset=-2).status_code == 200
    assert _set(signed_in, 4000, offset=-10).status_code == 200

    week = signed_in.get("/api/steps").get_json()
    assert week["from"] == _day(-6) and week["to"] == _day()
    assert week["days"] == [{"date": _day(-2), "steps": 12000}, {"date": _day(), "steps": 9000}]
    assert week["total"] == 21000 and week["average"] == 10500
    assert week["days_logged"] == 2 and week["days_at_goal"] == 2 and week["goal"] == 8000
    assert week["best"] == {"date": _day(-2), "steps": 12000}

    wide = signed_in.get(f"/api/steps?from={_day(-30)}&to={_day()}").get_json()
    assert wide["days_logged"] == 3


def test_an_empty_range_has_no_zeros(signed_in):
    empty = signed_in.get("/api/steps").get_json()
    assert empty["days"] == [] and empty["average"] is None and empty["best"] is None and empty["goal"] is None


def test_zero_clears_the_day(signed_in):
    _set(signed_in, 7000)
    assert _set(signed_in, 0).get_json() == {"date": _day(), "steps": None}
    assert DailySteps.query.count() == 0


@pytest.mark.parametrize("steps", [-1, 100_001, True, "5000", None, 5.5])
def test_bad_steps_are_rejected(signed_in, steps):
    assert _set(signed_in, steps).status_code == 400


@pytest.mark.parametrize("path", ["/api/steps/tomorrow", f"/api/steps/{_local(2)}", f"/api/steps/{_local(-800)}"])
def test_bad_days_are_rejected(signed_in, path):
    assert signed_in.put(path, json={"steps": 100}).status_code == 400


@pytest.mark.parametrize(
    "query",
    [f"from={_local(0)}&to={_local(-3)}", f"from={_local(-800)}&to={_local(0)}", "from=yesterday"],
)
def test_bad_ranges_are_rejected(signed_in, query):
    assert signed_in.get(f"/api/steps?{query}").status_code == 400


def test_deleting_the_account_removes_the_steps(app, user):
    db.session.add(DailySteps(user_id=user.id, date=clock.today(), steps=5000))
    db.session.commit()

    delete_user_account(user)

    assert DailySteps.query.count() == 0
