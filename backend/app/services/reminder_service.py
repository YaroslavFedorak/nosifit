"""Reminders the Telegram bot sends: for now, one to weigh in.

A reminder goes out once a day, on its weekdays, from its local time on.
It is skipped when it no longer helps: the weight of the day is already
logged, Telegram is not connected, or the person logged out of the bot.
"""
from __future__ import annotations

import logging
import threading
from datetime import datetime, time, timedelta

import requests
from sqlalchemy import or_, update

from backend.app.extensions import db
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.reminder import Reminder
from backend.app.models.telegram import TelegramIdentity
from backend.app.utils import clock
from backend.app.utils.validation import ValidationError

logger = logging.getLogger(__name__)

KINDS = ("weigh_in",)
DEFAULTS = {"weigh_in": {"time": "07:30", "days": list(range(7))}}
LOCALES = ("uk", "en", "pl", "ru")
# A reminder that could not go out on time (the server was down) is still
# sent within this window, and dropped after it: a morning weigh-in reminder
# at noon would only be noise.
LATE_LIMIT = timedelta(hours=2)
POLL_SECONDS = 60

TEXTS = {
    "uk": ("Час зважитися", "Запишіть вагу, поки не поснідали.", "Записати вагу"),
    "en": ("Time to weigh in", "Log your weight before breakfast.", "Log weight"),
    "pl": ("Czas się zważyć", "Zapisz wagę przed śniadaniem.", "Zapisz wagę"),
    "ru": ("Время взвеситься", "Запишите вес, пока не позавтракали.", "Записать вес"),
}
# The bot's weight handler answers this button (telegram_bot/handlers/weight.py).
WEIGHT_CALLBACK = "weight:ask"


def _serialize(reminder: Reminder | None, kind: str) -> dict:
    if reminder is None:
        return {"enabled": False, **DEFAULTS[kind]}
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


def save_reminder(user_id: int, kind: str, data, locale: str) -> dict:
    if kind not in KINDS:
        raise ValidationError("kind")
    enabled, at, days = _clean(data)
    reminder = Reminder.query.filter_by(user_id=user_id, kind=kind).first()
    if reminder is None:
        reminder = Reminder(user_id=user_id, kind=kind)
        db.session.add(reminder)
    changed_time = reminder.time != at
    reminder.enabled, reminder.time, reminder.days = enabled, at, days
    reminder.locale = locale if locale in LOCALES else "uk"
    if changed_time:
        # A new, later time today should still remind today.
        reminder.last_sent_on = None
    db.session.commit()
    return _serialize(reminder, kind)


def _claim(reminder: Reminder, day) -> bool:
    """Marks the reminder sent for ``day``; False when another process got there first."""
    result = db.session.execute(
        update(Reminder)
        .where(Reminder.id == reminder.id, or_(Reminder.last_sent_on.is_(None), Reminder.last_sent_on < day))
        .values(last_sent_on=day)
    )
    db.session.commit()
    return result.rowcount == 1


def due_reminders(now: datetime) -> list[tuple[Reminder, int]]:
    """The reminders to send at ``now`` (local time), each with its Telegram chat."""
    today = now.date()
    start = now - LATE_LIMIT
    earliest = start.time() if start.date() == today else time(0, 0)
    rows = (
        db.session.query(Reminder, TelegramIdentity.telegram_user_id)
        .join(TelegramIdentity, TelegramIdentity.user_id == Reminder.user_id)
        .filter(
            Reminder.enabled.is_(True),
            Reminder.time <= now.time(),
            Reminder.time >= earliest,
            or_(Reminder.last_sent_on.is_(None), Reminder.last_sent_on < today),
            TelegramIdentity.bot_logged_out_at.is_(None),
        )
        .all()
    )
    due = []
    for reminder, chat_id in rows:
        if str(now.weekday()) not in reminder.days.split(","):
            continue
        if reminder.kind == "weigh_in" and UserWeight.query.filter_by(user_id=reminder.user_id, date=today).first():
            continue
        due.append((reminder, chat_id))
    return due


def message_for(reminder: Reminder) -> dict:
    title, text, button = TEXTS.get(reminder.locale, TEXTS["uk"])
    return {
        "text": f"<b>{title}</b>\n{text}",
        "parse_mode": "HTML",
        "reply_markup": {"inline_keyboard": [[{"text": button, "callback_data": WEIGHT_CALLBACK}]]},
    }


def send_due(now: datetime, send) -> int:
    """Sends what is due through ``send(chat_id, message)``; returns how many went out."""
    sent = 0
    for reminder, chat_id in due_reminders(now):
        if not _claim(reminder, now.date()):
            continue
        try:
            send(chat_id, message_for(reminder))
            sent += 1
        except Exception:
            # Claimed but not delivered (the person blocked the bot, Telegram
            # is down): it is not retried, so one failure costs one reminder.
            logger.exception("Reminder %s was not delivered", reminder.id)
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
