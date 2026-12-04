"""Telegram messages to the administrators when something breaks.

Two alerts: an unhandled server error (500), and a day without a database
copy (ops/db-backup records each one in backup_runs). They go to the
Telegram chats linked to the ADMIN_EMAILS accounts.

A message names the error class and the line it came from, never the error
text: that can hold SQL parameters, that is, users' data.
"""
from __future__ import annotations

import html
import logging
import os
import threading
import traceback
from datetime import datetime, time, timezone
from time import monotonic

from flask import current_app, has_request_context, request
from sqlalchemy import func

from backend.app.extensions import db
from backend.app.models.ops import BackupRun
from backend.app.models.telegram import TelegramIdentity
from backend.app.models.user import User
from backend.app.utils.admin import parse_admin_emails

logger = logging.getLogger(__name__)

ERROR_REPEAT_SECONDS = 30 * 60
# The copy runs at 03:00 UTC and takes under a minute.
BACKUP_DUE = time(4, 0)
POLL_SECONDS = 300
_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

_lock = threading.Lock()
_send = None
_chat_ids: list[int] = []
_error_sent: dict[str, float] = {}
_backup_alerted_on = None


def configure(send) -> None:
    """``send(chat_id, message)`` delivers; None turns the alerts off."""
    global _send
    _send = send


def enabled() -> bool:
    return _send is not None


def refresh_chat_ids() -> list[int]:
    """Reads the admins' chats; errors use this copy, as the database may be what failed."""
    global _chat_ids
    emails = parse_admin_emails(current_app.config.get("ADMIN_EMAILS"))
    rows = []
    if emails:
        rows = (
            db.session.query(TelegramIdentity.telegram_user_id)
            .join(User, User.id == TelegramIdentity.user_id)
            .filter(func.lower(User.email).in_(emails), TelegramIdentity.bot_logged_out_at.is_(None))
            .all()
        )
    _chat_ids = [row[0] for row in rows]
    return _chat_ids


def _deliver(send, chat_ids: list[int], text: str) -> None:
    for chat_id in chat_ids:
        try:
            send(chat_id, {"text": text, "parse_mode": "HTML"})
        except Exception:
            logger.exception("Admin alert was not delivered")


def notify(text: str, *, wait: bool = False) -> int:
    """Sends ``text`` to every admin chat; returns how many chats it went to."""
    send, chat_ids = _send, list(_chat_ids)
    if send is None or not chat_ids:
        return 0
    if wait:
        _deliver(send, chat_ids, text)
    else:
        threading.Thread(target=_deliver, args=(send, chat_ids, text), daemon=True).start()
    return len(chat_ids)


def _origin(error: BaseException) -> str:
    frames = traceback.extract_tb(error.__traceback__)
    ours = [frame for frame in frames if frame.filename.startswith(_ROOT) and "site-packages" not in frame.filename]
    frame = (ours or frames or [None])[-1]
    if frame is None:
        return type(error).__name__
    where = os.path.relpath(frame.filename, _ROOT).replace(os.sep, "/")
    return f"{type(error).__name__} у {where}:{frame.lineno} ({frame.name})"


def report_error(error: BaseException) -> bool:
    """Tells the admins about a 500; the same place again only after ERROR_REPEAT_SECONDS."""
    if _send is None:
        return False
    origin = _origin(error)
    now = monotonic()
    with _lock:
        last = _error_sent.get(origin)
        if last is not None and now - last < ERROR_REPEAT_SECONDS:
            return False
        _error_sent[origin] = now
    route = ""
    if has_request_context():
        rule = request.url_rule.rule if request.url_rule else request.path
        route = f"\n{request.method} {html.escape(rule)}"
    text = f"⚠️ <b>Помилка 500 на сайті</b>{route}\n<code>{html.escape(origin)}</code>\nПодробиці в логах web на Railway."
    return notify(text) > 0


def last_backup() -> BackupRun | None:
    return BackupRun.query.order_by(BackupRun.finished_at.desc()).first()


def check_backup(now: datetime) -> bool:
    """One alert a day when today's database copy is missing after BACKUP_DUE (UTC)."""
    global _backup_alerted_on
    today = now.date()
    if now.time() < BACKUP_DUE or _backup_alerted_on == today:
        return False
    last = last_backup()
    if last is not None and last.finished_at >= datetime.combine(today, time.min, tzinfo=timezone.utc):
        return False
    _backup_alerted_on = today
    seen = last.finished_at.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if last else "жодної"
    notify(f"⚠️ <b>Сьогодні немає копії бази</b>\nОстання: {seen}.\nПодивіться сервіс db-backup на Railway.")
    return True


class AlertWorker:
    """A thread in the web process: keeps the admin chats fresh and watches the backups."""

    def __init__(self, app, poll_seconds: float = POLL_SECONDS):
        self.app = app
        self.poll_seconds = poll_seconds
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is None:
            self._thread = threading.Thread(target=self._run, name="admin-alerts", daemon=True)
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
                        refresh_chat_ids()
                        check_backup(datetime.now(timezone.utc))
                    finally:
                        db.session.remove()
            except Exception:
                logger.exception("Admin alert check failed")
            self._stop.wait(self.poll_seconds)


_worker: AlertWorker | None = None


def start_worker(app, send) -> AlertWorker | None:
    global _worker
    if _worker is None and send is not None and not app.config.get("TESTING"):
        configure(send)
        _worker = AlertWorker(app)
        _worker.start()
    return _worker


def stop_worker(timeout: float = 10.0) -> bool:
    global _worker
    worker, _worker = _worker, None
    configure(None)
    return worker.stop(timeout) if worker is not None else True
