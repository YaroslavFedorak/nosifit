import datetime as dt
from zoneinfo import ZoneInfo

import pytest
import requests

from backend.app.extensions import db
from backend.app.models.daily_steps import DailySteps
from backend.app.models.nutrition.meal import Meal
from backend.app.models.nutrition.meal_item import MealItem
from backend.app.models.nutrition.user_water import UserWater
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.recovery.sleep_entry import SleepEntry
from backend.app.models.reminder import Reminder
from backend.app.models.sport_activity import SportActivity
from backend.app.models.telegram import TelegramIdentity
from backend.app.models.training_session import SessionExercise, TrainingSession
from backend.app.models.user import User
from backend.app.services import reminder_service, retention_texts
from backend.app.services.consent import apply_consent
from backend.app.services.weekly_summary import WeekNumbers, collect_week
from backend.app.training.models.exercise import Exercise

KYIV = ZoneInfo("Europe/Kyiv")
MONDAY = dt.date(2026, 11, 30)
WEEK = dt.date(2026, 11, 23)
CHAT = 4242
LONG_AGO = dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc)
NBSP = " "


def at(hour, minute, day=MONDAY):
    return dt.datetime(day.year, day.month, day.day, hour, minute, tzinfo=KYIV)


def days_before(n, day=MONDAY):
    return day - dt.timedelta(days=n)


def logged(user, day):
    db.session.add(UserWater(user_id=user.id, date=day, amount=0.25))
    db.session.commit()


def meal(user, day, *calories):
    row = Meal(user_id=user.id, date=day, name="Lunch", category="lunch")
    db.session.add(row)
    db.session.flush()
    for kcal in calories:
        db.session.add(MealItem(meal_id=row.id, name="Food", calories=kcal))
    db.session.commit()


def run(now):
    sent = []
    reminder_service.send_due(now, lambda chat, message: sent.append((chat, message)))
    return sent


def callbacks(message):
    return [button["callback_data"] for row in message["reply_markup"]["inline_keyboard"] for button in row]


@pytest.fixture
def linked(user):
    apply_consent(user)
    identity = TelegramIdentity(user_id=user.id, telegram_user_id=CHAT, created_at=LONG_AGO)
    db.session.add(identity)
    db.session.commit()
    return identity


NUMBERS = WeekNumbers(
    active_days=5,
    previous_active_days=3,
    avg_kcal=1850,
    workouts=3,
    weight=81.9,
    weight_change=-0.5,
    avg_sleep_minutes=430,
    avg_steps=8237,
)


# --- The week's numbers -------------------------------------------------------------


def test_week_numbers_from_every_table(app, user):
    meal(user, WEEK, 1500, 300)
    meal(user, WEEK + dt.timedelta(days=1), 2000)

    squat = Exercise(name="Retention squat")
    db.session.add(squat)
    db.session.flush()
    workout = TrainingSession(user_id=user.id, status="active", started_at=dt.datetime(2026, 11, 25, 10, 0))
    empty = TrainingSession(user_id=user.id, status="active", started_at=dt.datetime(2026, 11, 26, 10, 0))
    db.session.add_all([workout, empty])
    db.session.flush()
    db.session.add(SessionExercise(session_id=workout.id, exercise_id=squat.id))
    db.session.add(SportActivity(user_id=user.id, sport="running", date=WEEK + dt.timedelta(days=4), duration_min=30))

    db.session.add_all(
        [
            UserWeight(user_id=user.id, weight=82.4, date=WEEK - dt.timedelta(days=3)),
            UserWeight(user_id=user.id, weight=82.0, date=WEEK + dt.timedelta(days=1)),
            UserWeight(user_id=user.id, weight=81.9, date=WEEK + dt.timedelta(days=5)),
        ]
    )
    for day, minutes in ((24, 420), (25, 440)):
        end = dt.datetime(2026, 11, day, 7, 0, tzinfo=KYIV)
        db.session.add(
            SleepEntry(user_id=user.id, sleep_start=end - dt.timedelta(minutes=minutes), sleep_end=end, duration_minutes=minutes)
        )
    db.session.add_all(
        [
            DailySteps(user_id=user.id, date=WEEK, steps=8000),
            DailySteps(user_id=user.id, date=WEEK + dt.timedelta(days=1), steps=8400),
        ]
    )
    db.session.commit()

    assert collect_week(user.id, WEEK) == WeekNumbers(
        active_days=5,
        previous_active_days=1,
        avg_kcal=1900,
        workouts=2,
        weight=81.9,
        weight_change=-0.5,
        avg_sleep_minutes=430,
        avg_steps=8200,
    )


def test_a_week_with_only_water_shows_only_the_days_line(app, user):
    logged(user, WEEK)
    logged(user, WEEK + dt.timedelta(days=2))

    numbers = collect_week(user.id, WEEK)

    assert not numbers.empty
    assert retention_texts.summary_lines(numbers, "uk") == ["Днів із записами: 2 з 7"]


def test_an_empty_week(app, user):
    db.session.add(Meal(user_id=user.id, date=WEEK, name="Lunch", category="lunch"))
    db.session.add(UserWater(user_id=user.id, date=WEEK, amount=0))
    db.session.commit()
    assert collect_week(user.id, WEEK).empty


# --- Texts ----------------------------------------------------------------------------


def test_numbers_follow_the_language():
    assert retention_texts.summary_lines(NUMBERS, "uk") == [
        "Днів із записами: 5 з 7, на 2 більше, ніж тижнем раніше",
        f"🍽 Їжа: у середньому 1{NBSP}850 ккал на день",
        "🏋️ Тренувань: 3",
        "⚖️ Вага: 81,9 кг (−0,5 кг за тиждень)",
        "🌙 Сон: у середньому 7 год 10 хв",
        f"👟 Кроки: у середньому 8{NBSP}200 на день",
    ]
    assert retention_texts.summary_lines(NUMBERS, "en") == [
        "Days with entries: 5 of 7, 2 more than the week before",
        "🍽 Food: 1,850 kcal a day on average",
        "🏋️ Workouts: 3",
        "⚖️ Weight: 81.9 kg (−0.5 kg this week)",
        "🌙 Sleep: 7 h 10 min on average",
        "👟 Steps: 8,200 a day on average",
    ]


def test_the_summary_shows_no_zeros():
    numbers = WeekNumbers(
        active_days=0,
        previous_active_days=3,
        avg_kcal=None,
        workouts=0,
        weight=80.0,
        weight_change=0.0,
        avg_sleep_minutes=480,
        avg_steps=None,
    )
    assert retention_texts.summary_lines(numbers, "uk") == ["⚖️ Вага: 80 кг (без змін)", "🌙 Сон: у середньому 8 год"]
    assert retention_texts.duration(45, "ru") == "45 мин"


def test_the_days_trend_needs_a_previous_week():
    def first_line(active, previous):
        numbers = WeekNumbers(active, previous, None, 0, None, None, None, None)
        return retention_texts.summary_lines(numbers, "uk")[0]

    assert first_line(4, 0) == "Днів із записами: 4 з 7"
    assert first_line(4, 4) == "Днів із записами: 4 з 7, як і тижнем раніше"
    assert first_line(2, 5) == "Днів із записами: 2 з 7, на 3 менше, ніж тижнем раніше"


def test_every_text_exists_in_four_languages():
    assert set(retention_texts.TEXTS) == {"uk", "en", "pl", "ru"}
    keys = set(retention_texts.TEXTS["uk"])
    assert all(set(texts) == keys for texts in retention_texts.TEXTS.values())
    assert retention_texts.week_range(MONDAY, "uk") == "30 листопада – 6 грудня"
    assert retention_texts.week_range(dt.date(2026, 12, 7), "en") == "7 – 13 Dec"
    assert retention_texts.weekly_message(NUMBERS, WEEK, "ru")["text"].startswith("<b>Ваша неделя, 23 – 29 ноября</b>\n")


# --- Sending --------------------------------------------------------------------------


def test_the_evening_nudge_when_nothing_is_logged(app, user, linked):
    logged(user, days_before(1))

    sent = run(at(20, 0))

    assert [chat for chat, _ in sent] == [CHAT]
    message = sent[0][1]
    assert message["text"].startswith("<b>Як минув день?</b>")
    assert callbacks(message) == ["today:open", "rt:off:evening"]
    assert run(at(20, 5)) == []


def test_no_evening_nudge_after_logging(app, user, linked):
    db.session.add(DailySteps(user_id=user.id, date=MONDAY, steps=1200))
    db.session.commit()
    assert run(at(20, 0)) == []


def test_no_messages_without_consent(app, user, linked):
    user.health_data_consent_at = None
    db.session.commit()
    logged(user, days_before(1))
    assert run(at(9, 0)) == []
    assert run(at(20, 0)) == []


def test_the_evening_pauses_after_three_quiet_evenings(app, user, linked):
    logged(user, dt.date(2026, 11, 26))
    evenings = [dt.date(2026, 11, day) for day in (27, 28, 29, 30)]
    assert [len(run(at(20, 0, day))) for day in evenings] == [1, 1, 1, 0]

    logged(user, dt.date(2026, 12, 1))
    assert len(run(at(20, 0, dt.date(2026, 12, 2)))) == 1


def test_no_evening_on_the_day_telegram_was_linked(app, user, linked):
    linked.created_at = at(10, 0)
    db.session.commit()
    assert run(at(20, 0)) == []
    assert len(run(at(20, 0, MONDAY + dt.timedelta(days=1)))) == 1


def test_nothing_after_turning_the_evening_off(app, user, linked):
    logged(user, days_before(1))
    reminder_service.turn_off(user.id, "evening")
    assert run(at(20, 0)) == []


def test_a_default_reminder_is_claimed_once(app, user, linked):
    logged(user, days_before(1))
    (due,) = reminder_service.due_reminders(at(20, 0))
    assert (due.kind, due.reminder) == ("evening", None)

    assert reminder_service._claim(due, MONDAY) is True
    assert reminder_service._claim(due, MONDAY) is False
    row = Reminder.query.filter_by(user_id=user.id, kind="evening").one()
    assert (row.enabled, row.last_sent_on, row.locale) == (True, MONDAY, "uk")


def test_the_weekly_summary_on_monday(app, user, linked):
    logged(user, WEEK + dt.timedelta(days=1))
    meal(user, WEEK + dt.timedelta(days=1), 1800)

    sent = run(at(9, 0))

    assert [chat for chat, _ in sent] == [CHAT]
    message = sent[0][1]
    assert message["text"] == (
        "<b>Ваш тиждень, 23 – 29 листопада</b>\n"
        "Днів із записами: 1 з 7\n"
        f"🍽 Їжа: у середньому 1{NBSP}800 ккал на день"
    )
    assert callbacks(message) == ["today:open", "rt:off:weekly"]
    assert run(at(9, 30)) == []


def test_one_comeback_note_then_silence(app, user, linked):
    logged(user, dt.date(2026, 11, 18))

    (sent,) = run(at(9, 0))
    assert sent[1]["text"].startswith("<b>Минулого тижня записів не було</b>")
    assert run(at(9, 0, dt.date(2026, 12, 7))) == []


def test_no_comeback_note_for_someone_already_back(app, user, linked):
    logged(user, dt.date(2026, 11, 18))
    logged(user, MONDAY)
    assert run(at(9, 0)) == []


def test_messages_use_the_bot_language(app, user, linked):
    linked.language = "pl"
    db.session.add(
        Reminder(user_id=user.id, kind="weigh_in", enabled=True, time=dt.time(7, 30), days="0,1,2,3,4,5,6", locale="en")
    )
    db.session.commit()
    logged(user, days_before(1))

    assert run(at(7, 31))[0][1]["text"].startswith("<b>Czas się zważyć</b>")
    assert run(at(20, 0))[0][1]["text"].startswith("<b>Jak minął dzień?</b>")


def test_a_blocked_chat_does_not_stop_the_others(app, user, linked):
    other = User(username="other", email="other@example.com", password="x")
    apply_consent(other)
    db.session.add(other)
    db.session.flush()
    db.session.add(TelegramIdentity(user_id=other.id, telegram_user_id=CHAT + 1, created_at=LONG_AGO))
    db.session.commit()
    logged(user, days_before(1))
    logged(other, days_before(1))

    delivered = []

    def send(chat, message):
        if chat == CHAT:
            response = requests.Response()
            response.status_code = 403
            raise requests.HTTPError("Forbidden: bot was blocked by the user", response=response)
        delivered.append(chat)

    assert reminder_service.send_due(at(20, 0), send) == 1
    assert delivered == [CHAT + 1]
