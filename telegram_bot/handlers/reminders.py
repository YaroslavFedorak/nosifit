""""Stop sending these" under the evening nudge and the weekly summary.

Those messages come from the web app (backend/app/services/reminder_service.py),
so the button can be pressed long after the bot last saw the person: the
setting is changed with a signed call that needs no session.
"""

import asyncio
import logging

from aiogram import F, Router
from aiogram.exceptions import TelegramAPIError
from aiogram.types import CallbackQuery, InlineKeyboardMarkup, Message

from telegram_bot.i18n import t
from telegram_bot.runtime import reminder_off

logger = logging.getLogger(__name__)
router = Router()

STOP = "rt:off:"
KINDS = ("evening", "weekly")


def _without_stop(markup: InlineKeyboardMarkup | None) -> InlineKeyboardMarkup | None:
    if markup is None:
        return None
    rows = [
        [button for button in row if not (button.callback_data or "").startswith(STOP)]
        for row in markup.inline_keyboard
    ]
    return InlineKeyboardMarkup(inline_keyboard=[row for row in rows if row])


@router.callback_query(F.data.startswith(STOP))
async def stop_sending(callback: CallbackQuery) -> None:
    kind = callback.data.removeprefix(STOP)
    if kind not in KINDS:
        await callback.answer()
        return
    try:
        await asyncio.to_thread(reminder_off, callback.from_user.id, kind)
    except Exception:
        logger.exception("The %s message was not turned off", kind)
        await callback.answer(t("w.error"), show_alert=True)
        return
    await callback.answer()
    message = callback.message
    if isinstance(message, Message) and message.reply_markup is not None:
        try:
            await message.edit_reply_markup(reply_markup=_without_stop(message.reply_markup))
        except TelegramAPIError:
            pass
    await callback.bot.send_message(callback.from_user.id, t("rt.off.done"))
