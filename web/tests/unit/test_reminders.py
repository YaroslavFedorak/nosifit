import datetime as dt
import time
from zoneinfo import ZoneInfo

import pytest
from aiogram.methods import SendMessage

from backend.app.extensions import db
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.reminder import Reminder
from backend.app.models.telegram import TelegramIdentity
from backend.app.services import reminder_service
from backend.app.services.account_service import delete_user_account
from telegram_bot.i18n import translate
from web.tests.security.test_telegram_auth import SECRET, bot_post
from web.tests.security.test_telegram_bot import ALICE, backend, bot  # noqa: F401  (fixtures)
from web.tests.unit.test_telegram_training import catalog, tg  # noqa: F401  (fixtures)

KYIV = ZoneInfo("Europe/Kyiv")
MONDAY = dt.date(2026, 11, 30)
CHAT = 4242
# Linked long ago and quiet since: the evening nudge and the weekly summary
# stay silent, so these tests see the weigh-in reminder alone.
LONG_AGO = dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc)


def at(hour, minute, day=MONDAY):
    return dt.datetime(day.year, day.month, day.day, hour, minute, tzinfo=KYIV)


@pytest.fixture
def signed_in(client, user):
    client.post("/auth/login", data={"email": user.email, "password": "password123"})
    return client


@pytest.fixture
def reminder(user):
    db.session.add(TelegramIdentity(user_id=user.id, telegram_user_id=CHAT, created_at=LONG_AGO))
    row = Reminder(user_id=user.id, kind="weigh_in", enabled=True, time=dt.time(7, 30), days="0,1,2,3,4,5,6", locale="en")
    db.session.add(row)
    db.session.commit()
    return row


def run(now):
    sent = []
    reminder_service.send_due(now, lambda chat, message: sent.append((chat, message)))
    return sent


def test_reminders_require_signing_in(client):
    assert client.get("/api/reminders").status_code == 401
    assert client.put("/api/reminders/weigh_in", json={"enabled": False, "time": "07:30", "days": []}).status_code == 401


def test_a_new_account_gets_the_default_reminders(signed_in):
    assert signed_in.get("/api/reminders").get_json() == {
        "telegram": False,
        "weigh_in": {"enabled": False, "time": "07:30", "days": [0, 1, 2, 3, 4, 5, 6]},
        "evening": {"enabled": True, "time": "20:00", "days": [0, 1, 2, 3, 4, 5, 6]},
        "weekly": {"enabled": True, "time": "09:00", "days": [0]},
    }


def test_saving_the_reminder(signed_in, user):
    body = {"enabled": True, "time": "06:45", "days": [4, 0, 2, 2], "locale": "pl"}
    assert signed_in.put("/api/reminders/weigh_in", json=body).get_json() == {"enabled": True, "time": "06:45", "days": [0, 2, 4]}
    assert signed_in.get("/api/reminders").get_json()["weigh_in"]["time"] == "06:45"
    assert Reminder.query.filter_by(user_id=user.id).one().locale == "pl"


def test_saving_the_evening_time(signed_in):
    body = {"enabled": True, "time": "21:15", "days": [0, 1, 2, 3, 4, 5, 6]}
    assert signed_in.put("/api/reminders/evening", json=body).get_json() == body
    assert signed_in.get("/api/reminders").get_json()["evening"]["time"] == "21:15"


def test_the_weekly_time_and_day_are_fixed(signed_in):
    body = {"enabled": True, "time": "18:00", "days": [3]}
    assert signed_in.put("/api/reminders/weekly", json=body).get_json() == {"enabled": True, "time": "09:00", "days": [0]}


def test_turning_off_keeps_the_settings(app, user):
    reminder_service.turn_off(user.id, "weekly", "pl")
    row = Reminder.query.filter_by(user_id=user.id, kind="weekly").one()
    assert (row.enabled, row.time, row.days, row.locale) == (False, dt.time(9, 0), "0", "pl")

    every_day = {"enabled": True, "time": "21:00", "days": [0, 1, 2, 3, 4, 5, 6]}
    reminder_service.save_reminder(user.id, "evening", every_day, "uk")
    reminder_service.turn_off(user.id, "evening", None)
    row = Reminder.query.filter_by(user_id=user.id, kind="evening").one()
    assert (row.enabled, row.time, row.locale) == (False, dt.time(21, 0), "uk")


@pytest.mark.parametrize(
    "path, body",
    [
        ("weigh_in", {"enabled": True, "time": "25:00", "days": [0]}),
        ("weigh_in", {"enabled": True, "time": "7.30", "days": [0]}),
        ("weigh_in", {"enabled": True, "time": "07:30", "days": []}),
        ("weigh_in", {"enabled": True, "time": "07:30", "days": [7]}),
        ("weigh_in", {"enabled": True, "time": "07:30", "days": [True]}),
        ("weigh_in", {"enabled": "yes", "time": "07:30", "days": [0]}),
        ("sleep", {"enabled": True, "time": "07:30", "days": [0]}),
    ],
)
def test_bad_reminders_are_refused(signed_in, path, body):
    assert signed_in.put(f"/api/reminders/{path}", json=body).status_code == 400


def test_the_reminder_goes_out_once_a_day(app, reminder):
    assert run(at(7, 29)) == []

    sent = run(at(7, 31))
    assert [chat for chat, _ in sent] == [CHAT]
    message = sent[0][1]
    assert "Time to weigh in" in message["text"]
    assert message["reply_markup"]["inline_keyboard"][0][0]["callback_data"] == "weight:ask"

    assert run(at(7, 45)) == []
    assert len(run(at(7, 31, MONDAY + dt.timedelta(days=1)))) == 1


def test_a_late_reminder_is_dropped(app, reminder):
    assert run(at(9, 31)) == []


def test_no_reminder_when_it_would_not_help(app, user, reminder):
    reminder.days = "1,2"
    db.session.commit()
    assert run(at(7, 40)) == []

    reminder.days = "0"
    db.session.add(UserWeight(user_id=user.id, weight=80, date=MONDAY))
    db.session.commit()
    assert run(at(7, 40)) == []


def test_no_reminder_after_logging_out_of_the_bot(app, user, reminder):
    TelegramIdentity.query.filter_by(user_id=user.id).one().bot_logged_out_at = dt.datetime.now(dt.timezone.utc)
    db.session.commit()
    assert run(at(7, 40)) == []


def test_a_failed_delivery_does_not_stop_the_others(app, reminder):
    def broken(chat, message):
        raise RuntimeError("blocked by the user")

    assert reminder_service.send_due(at(7, 40), broken) == 0


def test_the_worker_sends_in_the_background(app, reminder, monkeypatch):
    monkeypatch.setattr(reminder_service.clock, "now", lambda: at(7, 40))
    sent = []
    worker = reminder_service.ReminderWorker(app, lambda chat, message: sent.append(chat), poll_seconds=0.05)
    worker.start()
    try:
        deadline = time.monotonic() + 5
        while not sent and time.monotonic() < deadline:
            time.sleep(0.02)
    finally:
        assert worker.stop(timeout=5) is True
    assert sent == [CHAT]


def test_tests_never_start_the_real_worker(app):
    app.config["TELEGRAM_BOT_TOKEN"] = "123:abc"
    assert reminder_service.start_worker(app) is None


def test_deleting_the_account_removes_the_reminder(app, user, reminder):
    delete_user_account(user)
    assert Reminder.query.count() == 0


def test_the_reminder_button_asks_for_the_weight(tg):
    tg.callback("weight:ask")
    sent = [call for call in tg.session.calls if isinstance(call, SendMessage)]
    assert "Вага" in sent[-1].text


def test_the_signed_stop_turns_the_reminder_off(app, client, user):
    app.config["TELEGRAM_BOT_API_SECRET"] = SECRET
    db.session.add(TelegramIdentity(user_id=user.id, telegram_user_id=CHAT))
    db.session.commit()

    def stop(kind, telegram_user_id=CHAT):
        body = {"telegram_user_id": telegram_user_id, "kind": kind, "language": "en"}
        return bot_post(client, "/api/telegram/reminders/off", body)

    assert stop("weekly").status_code == 200
    row = Reminder.query.filter_by(user_id=user.id, kind="weekly").one()
    assert (row.enabled, row.locale) == (False, "en")
    assert stop("sleep").status_code == 400
    assert stop("evening", CHAT + 1).status_code == 404


def test_the_stop_button_needs_no_session(bot, bot_auth):
    bot.callback("rt:off:weekly")
    bot.callback("rt:off:weigh_in")

    assert bot_auth.reminder_off_calls == [(ALICE.id, "weekly")]
    assert bot.texts() == [translate("uk", "rt.off.done")]


def test_the_today_button_opens_the_card(bot, backend, monkeypatch):
    from telegram_bot.handlers import today
    from telegram_bot.services.widget_api import SendWidget

    def cards():
        return len([call for call in bot.session.calls if isinstance(call, SendWidget)])

    monkeypatch.setattr(today, "day_state", lambda api: '{"r":1,"n":"x"}')
    bot.callback("today:open")
    assert bot.texts()[-1] == translate("uk", "err.login_start")

    bot.callback("auth:login")
    before = cards()
    bot.callback("today:open")
    assert cards() == before + 1
