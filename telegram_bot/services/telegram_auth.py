"""Signed calls from the bot to the web app's /api/telegram/* endpoints.

The bot never sees a NosiFit password. It tells the web app which Telegram
user (numeric id from the update) is acting, and proves that it is the bot
by signing the request with TELEGRAM_BOT_API_SECRET.
"""

import json
from dataclasses import dataclass
from urllib.parse import urlsplit

import requests

from shared.bot_signature import sign_request
from telegram_bot.i18n import current_language, t
from telegram_bot.services.api import NosiFitAPI, NosiFitAPIError


class TelegramAuthError(NosiFitAPIError):
    """``code`` is the web app's error code (not_linked, invalid_code, ...)."""


@dataclass(frozen=True)
class TelegramUser:
    """What the bot forwards about the Telegram user. ``id`` is the identity."""

    id: int
    username: str | None = None
    name: str | None = None

    @classmethod
    def from_aiogram(cls, user) -> "TelegramUser":
        name = " ".join(
            part for part in (user.first_name, user.last_name) if part
        ).strip()
        return cls(id=int(user.id), username=user.username or None, name=name or None)

    def payload(self) -> dict:
        return {
            "telegram_user_id": self.id,
            "username": self.username,
            "name": self.name,
        }


def _signed_in(base_url: str, session: requests.Session, response: requests.Response) -> NosiFitAPI:
    try:
        user_id = response.json().get("user_id")
    except (ValueError, AttributeError):
        user_id = None
    return NosiFitAPI(
        base_url=base_url,
        session=session,
        user_id=user_id if isinstance(user_id, int) and not isinstance(user_id, bool) else None,
    )


class TelegramAuthClient:
    def __init__(self, base_url: str, secret: str, timeout: float = 15):
        self.base_url = base_url.rstrip("/")
        self.secret = secret
        self.timeout = timeout

    def _post(self, session: requests.Session, path: str, payload: dict) -> requests.Response:
        url = f"{self.base_url}{path}"
        body = json.dumps(payload, separators=(",", ":")).encode()
        headers = {
            "Content-Type": "application/json",
            **sign_request(self.secret, "POST", urlsplit(url).path, body),
        }
        try:
            response = session.post(
                url, data=body, headers=headers, timeout=self.timeout, allow_redirects=False
            )
        except requests.RequestException as exc:
            raise TelegramAuthError(t("err.connect"), "unavailable") from exc

        if response.ok:
            return response

        try:
            code = response.json().get("code")
        except (ValueError, AttributeError):
            code = None
        if response.status_code == 429:
            code = code if code == "too_many_attempts" else "rate_limited"
        raise TelegramAuthError(code or "error", code or "error")

    def login(self, user: TelegramUser) -> NosiFitAPI:
        """A NosiFit session for this Telegram user (TelegramAuthError not_linked)."""
        session = requests.Session()
        response = self._post(
            session, "/api/telegram/login", {**user.payload(), "language": current_language()}
        )
        return _signed_in(self.base_url, session, response)

    def restore(self, telegram_user_id: int) -> NosiFitAPI:
        """Reopen the session of a linked user after the bot lost it (restart).

        TelegramAuthError not_linked / logged_out when there is none to restore.
        """
        session = requests.Session()
        response = self._post(
            session,
            "/api/telegram/login",
            {"telegram_user_id": telegram_user_id, "restore": True, "language": current_language()},
        )
        return _signed_in(self.base_url, session, response)

    def logout(self, telegram_user_id: int) -> None:
        self._post(
            requests.Session(), "/api/telegram/logout", {"telegram_user_id": telegram_user_id}
        )

    def reminder_off(self, telegram_user_id: int, kind: str) -> None:
        self._post(
            requests.Session(),
            "/api/telegram/reminders/off",
            {"telegram_user_id": telegram_user_id, "kind": kind, "language": current_language()},
        )

    def register_start(self, user: TelegramUser, email: str) -> None:
        self._post(
            requests.Session(), "/api/telegram/register/start", {**user.payload(), "email": email}
        )

    def register_verify(self, user: TelegramUser, email: str, code: str) -> NosiFitAPI:
        session = requests.Session()
        response = self._post(
            session,
            "/api/telegram/register/verify",
            {**user.payload(), "email": email, "code": code},
        )
        return _signed_in(self.base_url, session, response)

    def link_url(self, user: TelegramUser, via: str = "password") -> tuple[str, int]:
        """One-time link; ``via`` (google / github / password) picks the
        sign-in page the link opens when the browser is not signed in."""
        data = self._post(
            requests.Session(), "/api/telegram/link-token", {**user.payload(), "via": via}
        ).json()
        return str(data["url"]), int(data.get("expires_in") or 600)
