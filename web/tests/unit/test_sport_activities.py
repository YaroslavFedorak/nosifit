import datetime as dt

import pytest
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models.sport_activity import SportActivity
from backend.app.models.user import User
from backend.app.services.account_service import delete_user_account
from backend.app.utils import clock


@pytest.fixture
def signed_in(client, user):
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


def _add(client, **body):
    return client.post("/api/sports/activities", json={"sport": "run", "duration_min": 30, **body})


def test_every_sport_route_requires_signing_in(client):
    assert client.get("/api/sports/run/activities").status_code == 401
    assert _add(client).status_code == 401
    assert client.delete("/api/sports/activities/1").status_code == 401


def test_log_list_and_delete_a_run(signed_in):
    created = _add(signed_in, distance_km=5.256, note="  easy  ")
    assert created.status_code == 201
    run = created.get_json()
    assert run["date"] == clock.today().isoformat()
    assert run["distance_km"] == 5.26 and run["note"] == "easy"

    listing = signed_in.get("/api/sports/run/activities").get_json()
    assert listing["has_distance"] is True
    assert [item["id"] for item in listing["items"]] == [run["id"]]
    this_week = listing["weeks"][-1]
    assert len(listing["weeks"]) == 8
    assert this_week == {**this_week, "sessions": 1, "minutes": 30, "distance_km": 5.26}

    assert signed_in.delete(f"/api/sports/activities/{run['id']}").status_code == 200
    assert signed_in.get("/api/sports/run/activities").get_json()["items"] == []


def test_sports_without_distance_keep_it_null(signed_in):
    assert _add(signed_in, sport="football", distance_km=3).status_code == 400
    assert _add(signed_in, sport="football", duration_min=90).status_code == 201

    weeks = signed_in.get("/api/sports/football/activities").get_json()["weeks"]
    assert weeks[-1]["distance_km"] is None and weeks[-1]["minutes"] == 90


@pytest.mark.parametrize(
    "body",
    [
        {"sport": "chess"},
        {"duration_min": 0},
        {"duration_min": 1441},
        {"duration_min": True},
        {"duration_min": "30"},
        {"distance_km": 0},
        {"distance_km": 1001},
        {"date": "yesterday"},
        {"date": (dt.date.today() + dt.timedelta(days=2)).isoformat()},
        {"note": 5},
    ],
)
def test_bad_input_is_rejected(signed_in, body):
    assert _add(signed_in, **body).status_code == 400
    assert SportActivity.query.count() == 0


def test_unknown_sport_listing_is_rejected(signed_in):
    assert signed_in.get("/api/sports/chess/activities").status_code == 400


def test_nobody_else_can_delete_a_session(app, signed_in, client):
    other = User(username="other", email="other@example.com", password=generate_password_hash("password123"))
    db.session.add(other)
    db.session.commit()
    foreign = SportActivity(user_id=other.id, sport="swim", date=clock.today(), duration_min=40)
    db.session.add(foreign)
    db.session.commit()

    assert signed_in.delete(f"/api/sports/activities/{foreign.id}").status_code == 404
    assert signed_in.delete("/api/sports/activities/abc").status_code == 404
    assert db.session.get(SportActivity, foreign.id) is not None


def test_deleting_the_account_removes_its_sessions(app, user):
    db.session.add(SportActivity(user_id=user.id, sport="yoga", date=clock.today(), duration_min=20))
    db.session.commit()

    delete_user_account(user)

    assert SportActivity.query.count() == 0
