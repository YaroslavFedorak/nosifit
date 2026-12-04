"""Messages the Telegram bot sends on a schedule: the weigh-in reminder, the
evening nudge and the weekly summary.

Each goes out at most once a day, on its weekdays, from its local time on,
to people with Telegram connected who have not logged out of the bot. It is
skipped when it would not help: the weight of the day is already logged,
something was logged today (evening), or the person has gone quiet (see
QUIET_DAYS and _weekly_message).
"""
from __future__ import annotations

import logging
import threading
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

import requests
from sqlalchemy import or_, update
from sqlalchemy.dialects.postgresql import insert

from backend.app.extensions import db
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.reminder import Reminder
from backend.app.models.telegram import TelegramIdentity
from backend.app.services import retention_texts, weekly_summary
from backend.app.services.consent import has_current_consent
from backend.app.utils import clock
from backend.app.utils.validation import ValidationError

logger = logging.getLogger(__name__)

KINDS = ("weigh_in", "evening", "weekly")
EVERY_DAY = tuple(range(7))
# A kind without a row of its own follows these. The weigh-in reminder is
# turned on by the person; the evening nudge and the weekly summary are on
# until they are turned off.
DEFAULTS = {
    "weigh_in": {"enabled": False, "time": "07:30", "days": EVERY_DAY},
    "evening": {"enabled": True, "time": "20:00", "days": EVERY_DAY},
    # The summary is about the Monday-to-Sunday week that has just ended.
    "weekly": {"enabled": True, "time": "09:00", "days": (0,)},
}
FIXED_SCHEDULE = ("weekly",)
# These read the person's records on the service's own initiative, which the
# health-data consent covers; without it they stay silent.
NEED_CONSENT = ("evening", "weekly")
LOCALES = ("uk", "en", "pl", "ru")
# A reminder that could not go out on time (the server was down) is still
# sent within this window, and dropped after it: a morning weigh-in reminder
# at noon would only be noise.
LATE_LIMIT = timedelta(hours=2)
POLL_SECONDS = 60
# The evening nudge stops this many evenings after the last entry (or after
# connecting Telegram) and comes back with the next entry: nudging someone
# who has left every day only gets the bot blocked.
QUIET_DAYS = 3

TEXTS = {
    "uk": ("Час зважитися", "Запишіть вагу, поки не поснідали.", "Записати вагу"),
    "en": ("Time to weigh in", "Log your weight before breakfast.", "Log weight"),
    "pl": ("Czas się zważyć", "Zapisz wagę przed śniadaniem.", "Zapisz wagę"),
    "ru": ("Время взвеситься", "Запишите вес, пока не позавтракали.", "Записать вес"),
}
# The bot's weight handler answers this button (telegram_bot/handlers/weight.py).
WEIGHT_CALLBACK = "weight:ask"


def _default_time(kind: str) -> time:
    return datetime.strptime(DEFAULTS[kind]["time"], "%H:%M").time()


def _default_days(kind: str) -> str:
    return ",".join(str(day) for day in DEFAULTS[kind]["days"])


def _serialize(reminder: Reminder | None, kind: str) -> dict:
    if reminder is None:
        default = DEFAULTS[kind]
        return {"enabled": default["enabled"], "time": default["time"], "days": list(default["days"])}
    return {
        "enabled": reminder.enabled,
        "time": reminder.time.strftime("%H:%M"),
        "days": [int(day) for day in reminder.days.split(",") if day],
    }


def get_reminders(user_id: int) -> dict:
    rows = {row.kind: row for row in Reminder.query.filter_by(user_id=user_id).all()}
    identity = TelegramIdentity.query.filter_by(user_id=user_id).first()
    return {
        "telegram": identity is not None and identity.bot_logged_out_at is None,
        **{kind: _serialize(rows.get(kind), kind) for kind in KINDS},
    }


def _clean(data) -> tuple[bool, time, str]:
    if not isinstance(data, dict):
        raise ValidationError("invalid")
    enabled = data.get("enabled")
    if not isinstance(enabled, bool):
        raise ValidationError("enabled")
    try:
        at = datetime.strptime(str(data.get("time")), "%H:%M").time()
    except ValueError:
        raise ValidationError("time") from None
    days = data.get("days")
    if (
        not isinstance(days, list)
        or any(isinstance(day, bool) or not isinstance(day, int) or not 0 <= day <= 6 for day in days)
        or (enabled and not days)
    ):
        raise ValidationError("days")
    return enabled, at, ",".join(str(day) for day in sorted(set(days)))


def _row(user_id: int, kind: str) -> Reminder:
    reminder = Reminder.query.filter_by(user_id=user_id, kind=kind).first()
    if reminder is None:
        reminder = Reminder(
            user_id=user_id,
            kind=kind,
            enabled=DEFAULTS[kind]["enabled"],
            time=_default_time(kind),
            days=_default_days(kind),
            locale="uk",
        )
        db.session.add(reminder)
    return reminder


def save_reminder(user_id: int, kind: str, data, locale: str) -> dict:
    if kind not in KINDS:
        raise ValidationError("kind")
    enabled, at, days = _clean(data)
    if kind in FIXED_SCHEDULE:
        at, days = _default_time(kind), _default_days(kind)
    reminder = _row(user_id, kind)
    changed_time = reminder.time != at
    reminder.enabled, reminder.time, reminder.days = enabled, at, days
    reminder.locale = locale if locale in LOCALES else "uk"
    if changed_time:
        # A new, later time today should still remind today.
        reminder.last_sent_on = None
    db.session.commit()
    return _serialize(reminder, kind)


def turn_off(user_id: int, kind: str, locale: str | None = None) -> None:
    """The "stop sending these" button: the rest of the settings stays as it was."""
    if kind not in KINDS:
        raise ValidationError("kind")
    reminder = _row(user_id, kind)
    reminder.enabled = False
    if locale in LOCALES:
        reminder.locale = locale
    db.session.commit()


@dataclass(frozen=True)
class Due:
    """A message whose time has come; ``reminder`` is None while the kind follows its defaults."""

    kind: str
    user_id: int
    chat_id: int
    reminder: Reminder | None
    language: str
    linked_on: date


def _language(bot_language: str | None, saved: str | None) -> str:
    """The chat's language first: the bot reports it at each sign-in."""
    for language in (bot_language, saved):
        if language in LOCALES:
            return language
    return "uk"


def _schedule(reminder: Reminder | None, kind: str) -> tuple[bool, time, list[str]]:
    if reminder is None:
        return DEFAULTS[kind]["enabled"], _default_time(kind), [str(day) for day in DEFAULTS[kind]["days"]]
    return reminder.enabled, reminder.time, reminder.days.split(",")


def due_reminders(now: datetime) -> list[Due]:
    """The messages to send at ``now`` (local time)."""
    today = now.date()
    start = now - LATE_LIMIT
    earliest = start.time() if start.date() == today else time(0, 0)
    identities = TelegramIdentity.query.filter(TelegramIdentity.bot_logged_out_at.is_(None)).all()
    if not identities:
        return []
    rows = {
        (row.user_id, row.kind): row
        for row in Reminder.query.filter(Reminder.user_id.in_([identity.user_id for identity in identities])).all()
    }
    due = []
    for identity in identities:
        for kind in KINDS:
            reminder = rows.get((identity.user_id, kind))
            enabled, at, days = _schedule(reminder, kind)
            if not enabled or not earliest <= at <= now.time() or str(now.weekday()) not in days:
                continue
            if reminder is not None and reminder.last_sent_on is not None and reminder.last_sent_on >= today:
                continue
            if kind == "weigh_in" and UserWeight.query.filter_by(user_id=identity.user_id, date=today).first():
                continue
            if kind in NEED_CONSENT and not has_current_consent(identity.user):
                continue
            due.append(
                Due(
                    kind=kind,
                    user_id=identity.user_id,
                    chat_id=identity.telegram_user_id,
                    reminder=reminder,
                    language=_language(identity.language, reminder.locale if reminder else None),
                    linked_on=clock.to_local_date(identity.created_at),
                )
            )
    return due


def _claim_row(user_id: int, kind: str, day: date) -> bool:
    result = db.session.execute(
        update(Reminder)
        .where(
            Reminder.user_id == user_id,
            Reminder.kind == kind,
            Reminder.enabled.is_(True),
            or_(Reminder.last_sent_on.is_(None), Reminder.last_sent_on < day),
        )
        .values(last_sent_on=day)
    )
    db.session.commit()
    return result.rowcount == 1


def _claim(due: Due, day: date) -> bool:
    """Marks the message sent for ``day``; False when another process got there first.

    A kind that follows its defaults has no row yet: the claim creates it,
    and when a row appeared meanwhile (the other process, or the person
    saving the setting) the claim falls back to that row.
    """
    if due.reminder is None:
        result = db.session.execute(
            insert(Reminder)
            .values(
                user_id=due.user_id,
                kind=due.kind,
                enabled=True,
                time=_default_time(due.kind),
                days=_default_days(due.kind),
                locale=due.language,
                last_sent_on=day,
            )
            .on_conflict_do_nothing(constraint="uq_reminders_user_kind")
            .returning(Reminder.id)
        )
        created = result.first() is not None
        db.session.commit()
        if created:
            return True
    return _claim_row(due.user_id, due.kind, day)


def _weigh_in_message(language: str) -> dict:
    title, text, button = TEXTS[language]
    return {
        "text": f"<b>{title}</b>\n{text}",
        "parse_mode": "HTML",
        "reply_markup": {"inline_keyboard": [[{"text": button, "callback_data": WEIGHT_CALLBACK}]]},
    }


def _evening_message(due: Due, today: date) -> dict | None:
    last = weekly_summary.last_entry_day(due.user_id, today)
    if last == today:
        return None
    anchor = max(day for day in (last, due.linked_on) if day is not None)
    if not today - timedelta(days=QUIET_DAYS) <= anchor < today:
        return None
    return retention_texts.evening_message(due.language)


def _weekly_message(due: Due, today: date) -> dict | None:
    """The summary of last week; for an empty week one comeback note, then silence."""
    week_start = today - timedelta(days=today.weekday() + 7)
    numbers = weekly_summary.collect_week(due.user_id, week_start)
    if not numbers.empty:
        return retention_texts.weekly_message(numbers, week_start, due.language)
    last = weekly_summary.last_entry_day(due.user_id, today)
    if last == today:
        return None
    anchor = max(day for day in (last, due.linked_on) if day is not None)
    if anchor < week_start - timedelta(days=7):
        return None
    return retention_texts.comeback_message(due.language)


def message_for(due: Due, now: datetime) -> dict | None:
    if due.kind == "evening":
        return _evening_message(due, now.date())
    if due.kind == "weekly":
        return _weekly_message(due, now.date())
    return _weigh_in_message(due.language)


def _blocked(error: Exception) -> bool:
    response = getattr(error, "response", None)
    return isinstance(error, requests.HTTPError) and response is not None and response.status_code == 403


def send_due(now: datetime, send) -> int:
    """Sends what is due through ``send(chat_id, message)``; returns how many went out."""
    sent = 0
    for due in due_reminders(now):
        # Claimed first, decided after: a message that is not needed today
        # is not looked at again until tomorrow.
        if not _claim(due, now.date()):
            continue
        try:
            message = message_for(due, now)
            if message is None:
                continue
            send(due.chat_id, message)
            sent += 1
        except Exception as error:
            # Claimed but not delivered: it is not retried, so one failure
            # costs one message.
            if _blocked(error):
                logger.warning("The %s message to user %s was refused: the bot is blocked", due.kind, due.user_id)
            else:
                logger.exception("The %s message to user %s was not delivered", due.kind, due.user_id)
    return sent


def telegram_sender(token: str):
    def send(chat_id: int, message: dict) -> None:
        response = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, **message},
            timeout=10,
        )
        response.raise_for_status()

    return send


class ReminderWorker:
    """A thread in the web process that sends due reminders once a minute.

    The database decides what is due and who sent it (see ``_claim``), so two
    processes at once - the old and the new one during a deploy - still send
    each reminder once.
    """

    def __init__(self, app, send, poll_seconds: float = POLL_SECONDS):
        self.app = app
        self.send = send
        self.poll_seconds = poll_seconds
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is None:
            self._thread = threading.Thread(target=self._run, name="reminders", daemon=True)
            self._thread.start()

    def stop(self, timeout: float = 10.0) -> bool:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout)
            return not self._thread.is_alive()
        return True

    def _run(self) -> None:
        while not self._stop.is_set():
            try:
                with self.app.app_context():
                    try:
                        send_due(clock.now(), self.send)
                    finally:
                        db.session.remove()
            except Exception:  # never let one bad run end the thread
                logger.exception("Reminder run failed")
            self._stop.wait(self.poll_seconds)


_worker: ReminderWorker | None = None


def start_worker(app) -> ReminderWorker | None:
    """Starts the reminders; without a bot token there is nothing to send them with."""
    global _worker
    token = app.config.get("TELEGRAM_BOT_TOKEN")
    # Tests never message real people, whatever token the developer's .env holds.
    if _worker is None and token and not app.config.get("TESTING"):
        _worker = ReminderWorker(app, telegram_sender(token))
        _worker.start()
    return _worker


def stop_worker(timeout: float = 10.0) -> bool:
    global _worker
    worker, _worker = _worker, None
    return worker.stop(timeout) if worker is not None else True
