"""Admin alerts (server errors, missing database copy) and the sign-up funnel."""

import threading
from datetime import date, datetime, timedelta, timezone

import pytest
from flask import g
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models.activity_event import ActivityEvent
from backend.app.models.ops import BackupRun, FunnelCount
from backend.app.models.telegram import TelegramIdentity
from backend.app.models.user import User
from backend.app.services import admin_alerts, funnel

BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"
ADMIN_EMAIL = "boss@example.com"


class FakeSend:
    def __init__(self):
        self.messages = []
        self.arrived = threading.Event()

    def __call__(self, chat_id, message):
        self.messages.append((chat_id, message["text"]))
        self.arrived.set()


@pytest.fixture
def send():
    fake = FakeSend()
    admin_alerts.configure(fake)
    admin_alerts._error_sent.clear()
    admin_alerts._backup_alerted_on = None
    yield fake
    admin_alerts.configure(None)
    admin_alerts._error_sent.clear()
    admin_alerts._backup_alerted_on = None
    admin_alerts._chat_ids = []


@pytest.fixture
def admin(app):
    app.config["ADMIN_EMAILS"] = ADMIN_EMAIL.upper()
    user = User(username="boss", email=ADMIN_EMAIL, password=generate_password_hash("password123"))
    db.session.add(user)
    db.session.commit()
    db.session.add(TelegramIdentity(user_id=user.id, telegram_user_id=777))
    db.session.commit()
    admin_alerts.refresh_chat_ids()
    return user


def _count(step):
    row = db.session.get(FunnelCount, (datetime.now(timezone.utc).date(), step))
    return row.count if row else 0


# --- Funnel ------------------------------------------------------------------------


def _post(client, step, agent=BROWSER):
    return client.post("/funnel", json={"step": step}, headers={"User-Agent": agent})


def test_onboarding_step_is_counted(client):
    assert _post(client, "ob_goal").status_code == 204
    assert _post(client, "ob_goal").status_code == 204
    assert _count("ob_goal") == 2


@pytest.mark.parametrize("body", [{"step": "ob_nope"}, {"step": 5}, {}, None])
def test_unknown_step_is_rejected(client, body):
    assert client.post("/funnel", json=body).status_code == 400
    assert FunnelCount.query.count() == 0


@pytest.mark.parametrize("step", ["ob_goal", "landing"])
def test_signed_in_user_is_not_counted(client, user, step):
    client.post("/auth/login", data={"email": "test@example.com", "password": "password123"})
    g.pop("_login_user", None)
    assert _post(client, step).status_code == 204
    assert _count(step) == 0


@pytest.mark.parametrize("agent", ["Mozilla/5.0 (compatible; Googlebot/2.1)", "Google-Safety", ""])
def test_robots_are_not_counted(client, agent):
    assert _post(client, "ob_goal", agent).status_code == 204
    assert _post(client, "landing", agent).status_code == 204
    assert FunnelCount.query.count() == 0


def test_opening_the_landing_counts_nothing(client):
    assert client.get("/", headers={"User-Agent": BROWSER}).status_code == 200
    assert _count("landing") == 0


def test_landing_visit_counts_once_per_half_hour(client):
    for _ in range(3):
        assert _post(client, "landing").status_code == 204
    assert _count("landing") == 1


def test_funnel_section_adds_registrations_and_first_actions(app):
    today = date(2026, 6, 30)
    funnel.count_step("landing", today)
    funnel.count_step("landing", today)
    funnel.count_step("ob_result", today)
    funnel.count_step("ob_result", today - timedelta(days=40))
    active = User(username="a", email="a@example.com", password="x", created_at=datetime(2026, 6, 29, 12))
    idle = User(username="b", email="b@example.com", password="x", created_at=datetime(2026, 6, 29, 13))
    db.session.add_all([active, idle])
    db.session.commit()
    db.session.add(ActivityEvent(user_id=active.id, day=today, event="meal", source="web"))
    db.session.commit()

    section = funnel.funnel_section(today - timedelta(days=29), today)

    counts = {row["step"]: row["count"] for row in section["steps"]}
    assert counts["landing"] == 2 and counts["ob_result"] == 1 and counts["ob_goal"] == 0
    assert list(counts)[0] == "landing" and list(counts)[-1] == "ob_result"
    assert section["since"] == (today - timedelta(days=40)).isoformat()
    assert (section["registered"], section["activated"]) == (2, 1)


# --- Server errors -----------------------------------------------------------------


def test_server_error_alerts_admins_without_error_text(app, client, admin, send, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("secret user data")

    monkeypatch.setattr("web.app.routes.public.root.load_translation", broken)

    assert client.get("/", headers={"User-Agent": BROWSER}).status_code == 500
    assert send.arrived.wait(5)
    chat_id, text = send.messages[0]
    assert chat_id == 777
    # The last frame of our own code: here the patched function itself.
    assert "RuntimeError" in text and "test_admin_alerts_and_funnel.py" in text and "(broken)" in text
    assert "GET /" in text
    assert "secret" not in text

    send.arrived.clear()
    client.get("/", headers={"User-Agent": BROWSER})
    assert not send.arrived.wait(0.5)
    assert len(send.messages) == 1


def test_no_alert_without_a_sender(app, admin):
    admin_alerts.configure(None)
    assert admin_alerts.report_error(RuntimeError("x")) is False


def test_logged_out_bot_gets_no_alerts(app, admin, send):
    identity = TelegramIdentity.query.filter_by(user_id=admin.id).one()
    identity.bot_logged_out_at = datetime.now(timezone.utc)
    db.session.commit()
    assert admin_alerts.refresh_chat_ids() == []


# --- Backups -----------------------------------------------------------------------


def test_missing_backup_alerts_once_a_day(app, admin, send):
    morning = datetime(2026, 12, 5, 3, 30, tzinfo=timezone.utc)
    assert admin_alerts.check_backup(morning) is False

    later = datetime(2026, 12, 5, 5, 0, tzinfo=timezone.utc)
    db.session.add(BackupRun(finished_at=later - timedelta(days=1), size_bytes=1000, tables=47))
    db.session.commit()
    assert admin_alerts.check_backup(later) is True
    assert send.arrived.wait(5)
    assert "2026-12-04 05:00 UTC" in send.messages[0][1]
    assert admin_alerts.check_backup(later + timedelta(hours=1)) is False


def test_todays_backup_means_no_alert(app, admin, send):
    db.session.add(BackupRun(finished_at=datetime(2026, 12, 5, 3, 1, tzinfo=timezone.utc), size_bytes=1000, tables=47))
    db.session.commit()
    assert admin_alerts.check_backup(datetime(2026, 12, 5, 9, 0, tzinfo=timezone.utc)) is False


# --- Admin page --------------------------------------------------------------------


def test_admin_data_has_funnel_and_service_state(app, admin, send):
    db.session.add(BackupRun(size_bytes=311296, tables=47))
    db.session.commit()
    client = app.test_client()
    client.post("/auth/login", data={"email": ADMIN_EMAIL, "password": "password123"})
    g.pop("_login_user", None)

    body = client.get("/admin/analytics/data?range=7").get_json()
    assert {"funnel", "ops"} <= set(body)
    assert body["ops"]["alerts_enabled"] is True
    assert body["ops"]["alert_chats"] == 1
    assert body["ops"]["last_backup"]["tables"] == 47
    assert body["ops"]["last_backup"]["finished_at"].endswith("+00:00")

    g.pop("_login_user", None)
    assert client.post("/admin/alerts/test").get_json() == {"sent": 1}
    assert "Тестове" in send.messages[-1][1]


def test_test_alert_is_admin_only(app, client, user, admin):
    client.post("/auth/login", data={"email": "test@example.com", "password": "password123"})
    g.pop("_login_user", None)
    assert client.post("/admin/alerts/test").status_code == 404
