"""The evening nudge, the weekly summary and the comeback note, in four languages.

Every builder returns a Telegram sendMessage body. Buttons carry callback
data the bot answers: TODAY_CALLBACK (telegram_bot/handlers/today.py) and
STOP_CALLBACK + kind (telegram_bot/handlers/reminders.py).
"""
from __future__ import annotations

from datetime import date, timedelta

from backend.app.services.weekly_summary import WeekNumbers

TODAY_CALLBACK = "today:open"
STOP_CALLBACK = "rt:off:"
NBSP = " "
MINUS = "−"

TEXTS = {
    "uk": {
        "evening.title": "Як минув день?",
        "evening.text": "Сьогодні ще нічого не записано. Вистачить хвилини, щоб день не випав із тижня.",
        "weekly.title": "Ваш тиждень, {range}",
        "weekly.days": "Днів із записами: {n} з 7",
        "weekly.more": "на {n} більше, ніж тижнем раніше",
        "weekly.fewer": "на {n} менше, ніж тижнем раніше",
        "weekly.same": "як і тижнем раніше",
        "weekly.food": "🍽 Їжа: у середньому {n} ккал на день",
        "weekly.workouts": "🏋️ Тренувань: {n}",
        "weekly.weight": "⚖️ Вага: {kg} кг",
        "weekly.change": "{kg} кг за тиждень",
        "weekly.unchanged": "без змін",
        "weekly.sleep": "🌙 Сон: у середньому {duration}",
        "weekly.steps": "👟 Кроки: у середньому {n} на день",
        "comeback.title": "Минулого тижня записів не було",
        "comeback.text": "Новий тиждень — добрий момент почати знову. Почніть сьогодні з одного запису.",
        "button.today": "📅 Сьогодні",
        "button.stop": "Більше не надсилати",
        "hours": "{n} год",
        "minutes": "{n} хв",
        "months": "січня|лютого|березня|квітня|травня|червня|липня|серпня|вересня|жовтня|листопада|грудня",
    },
    "en": {
        "evening.title": "How did today go?",
        "evening.text": "Nothing logged yet today. A minute is enough to keep the day in your week.",
        "weekly.title": "Your week, {range}",
        "weekly.days": "Days with entries: {n} of 7",
        "weekly.more": "{n} more than the week before",
        "weekly.fewer": "{n} fewer than the week before",
        "weekly.same": "the same as the week before",
        "weekly.food": "🍽 Food: {n} kcal a day on average",
        "weekly.workouts": "🏋️ Workouts: {n}",
        "weekly.weight": "⚖️ Weight: {kg} kg",
        "weekly.change": "{kg} kg this week",
        "weekly.unchanged": "no change",
        "weekly.sleep": "🌙 Sleep: {duration} on average",
        "weekly.steps": "👟 Steps: {n} a day on average",
        "comeback.title": "No entries last week",
        "comeback.text": "A new week is a good moment to start again. Begin with one entry today.",
        "button.today": "📅 Today",
        "button.stop": "Stop sending these",
        "hours": "{n} h",
        "minutes": "{n} min",
        "months": "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec",
    },
    "pl": {
        "evening.title": "Jak minął dzień?",
        "evening.text": "Dziś nic jeszcze nie zapisano. Wystarczy minuta, żeby dzień nie wypadł z tygodnia.",
        "weekly.title": "Twój tydzień, {range}",
        "weekly.days": "Dni z wpisami: {n} z 7",
        "weekly.more": "o {n} więcej niż tydzień wcześniej",
        "weekly.fewer": "o {n} mniej niż tydzień wcześniej",
        "weekly.same": "tyle samo co tydzień wcześniej",
        "weekly.food": "🍽 Jedzenie: średnio {n} kcal dziennie",
        "weekly.workouts": "🏋️ Treningi: {n}",
        "weekly.weight": "⚖️ Waga: {kg} kg",
        "weekly.change": "{kg} kg w tym tygodniu",
        "weekly.unchanged": "bez zmian",
        "weekly.sleep": "🌙 Sen: średnio {duration}",
        "weekly.steps": "👟 Kroki: średnio {n} dziennie",
        "comeback.title": "W zeszłym tygodniu nie było wpisów",
        "comeback.text": "Nowy tydzień to dobry moment, żeby zacząć od nowa. Zacznij dziś od jednego wpisu.",
        "button.today": "📅 Dziś",
        "button.stop": "Nie wysyłaj więcej",
        "hours": "{n} h",
        "minutes": "{n} min",
        "months": "stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia",
    },
    "ru": {
        "evening.title": "Как прошёл день?",
        "evening.text": "Сегодня ещё ничего не записано. Хватит минуты, чтобы день не выпал из недели.",
        "weekly.title": "Ваша неделя, {range}",
        "weekly.days": "Дней с записями: {n} из 7",
        "weekly.more": "на {n} больше, чем неделей раньше",
        "weekly.fewer": "на {n} меньше, чем неделей раньше",
        "weekly.same": "как и неделей раньше",
        "weekly.food": "🍽 Еда: в среднем {n} ккал в день",
        "weekly.workouts": "🏋️ Тренировок: {n}",
        "weekly.weight": "⚖️ Вес: {kg} кг",
        "weekly.change": "{kg} кг за неделю",
        "weekly.unchanged": "без изменений",
        "weekly.sleep": "🌙 Сон: в среднем {duration}",
        "weekly.steps": "👟 Шаги: в среднем {n} в день",
        "comeback.title": "На прошлой неделе записей не было",
        "comeback.text": "Новая неделя — хороший момент начать заново. Начните сегодня с одной записи.",
        "button.today": "📅 Сегодня",
        "button.stop": "Больше не присылать",
        "hours": "{n} ч",
        "minutes": "{n} мин",
        "months": "января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря",
    },
}


def _texts(locale: str) -> dict:
    return TEXTS.get(locale, TEXTS["uk"])


def number(value: int, locale: str) -> str:
    grouped = f"{value:,}"
    return grouped if locale == "en" else grouped.replace(",", NBSP)


def kilograms(value: float, locale: str, signed: bool = False) -> str:
    text = f"{abs(value):.1f}".removesuffix(".0")
    if locale != "en":
        text = text.replace(".", ",")
    if signed:
        text = ("+" if value > 0 else MINUS) + text
    elif value < 0:
        text = MINUS + text
    return text


def duration(minutes: int, locale: str) -> str:
    texts = _texts(locale)
    hours, rest = divmod(minutes, 60)
    parts = []
    if hours:
        parts.append(texts["hours"].format(n=hours))
    if rest or not hours:
        parts.append(texts["minutes"].format(n=rest))
    return " ".join(parts)


def week_range(week_start: date, locale: str) -> str:
    months = _texts(locale)["months"].split("|")
    last = week_start + timedelta(days=6)
    end = f"{last.day} {months[last.month - 1]}"
    if last.month == week_start.month:
        return f"{week_start.day} – {end}"
    return f"{week_start.day} {months[week_start.month - 1]} – {end}"


def _steps(value: int) -> int:
    return round(value, -2) if value >= 1000 else value


def _message(text: str, buttons: list[dict]) -> dict:
    return {
        "text": text,
        "parse_mode": "HTML",
        "reply_markup": {"inline_keyboard": [[button] for button in buttons]},
    }


def _today_button(texts: dict) -> dict:
    return {"text": texts["button.today"], "callback_data": TODAY_CALLBACK}


def _stop_button(texts: dict, kind: str) -> dict:
    return {"text": texts["button.stop"], "callback_data": STOP_CALLBACK + kind}


def evening_message(locale: str) -> dict:
    texts = _texts(locale)
    return _message(
        f"<b>{texts['evening.title']}</b>\n{texts['evening.text']}",
        [_today_button(texts), _stop_button(texts, "evening")],
    )


def _days_line(numbers: WeekNumbers, texts: dict) -> str:
    line = texts["weekly.days"].format(n=numbers.active_days)
    if numbers.previous_active_days:
        difference = numbers.active_days - numbers.previous_active_days
        if difference > 0:
            line += ", " + texts["weekly.more"].format(n=difference)
        elif difference < 0:
            line += ", " + texts["weekly.fewer"].format(n=-difference)
        else:
            line += ", " + texts["weekly.same"]
    return line


def summary_lines(numbers: WeekNumbers, locale: str) -> list[str]:
    texts = _texts(locale)
    lines = []
    if numbers.active_days:
        lines.append(_days_line(numbers, texts))
    if numbers.avg_kcal:
        lines.append(texts["weekly.food"].format(n=number(numbers.avg_kcal, locale)))
    if numbers.workouts:
        lines.append(texts["weekly.workouts"].format(n=numbers.workouts))
    if numbers.weight is not None:
        line = texts["weekly.weight"].format(kg=kilograms(numbers.weight, locale))
        if numbers.weight_change is not None:
            change = (
                texts["weekly.change"].format(kg=kilograms(numbers.weight_change, locale, signed=True))
                if numbers.weight_change
                else texts["weekly.unchanged"]
            )
            line += f" ({change})"
        lines.append(line)
    if numbers.avg_sleep_minutes:
        lines.append(texts["weekly.sleep"].format(duration=duration(numbers.avg_sleep_minutes, locale)))
    if numbers.avg_steps:
        lines.append(texts["weekly.steps"].format(n=number(_steps(numbers.avg_steps), locale)))
    return lines


def weekly_message(numbers: WeekNumbers, week_start: date, locale: str) -> dict:
    texts = _texts(locale)
    title = texts["weekly.title"].format(range=week_range(week_start, locale))
    body = "\n".join([f"<b>{title}</b>", *summary_lines(numbers, locale)])
    return _message(body, [_today_button(texts), _stop_button(texts, "weekly")])


def comeback_message(locale: str) -> dict:
    texts = _texts(locale)
    return _message(
        f"<b>{texts['comeback.title']}</b>\n{texts['comeback.text']}",
        [_today_button(texts), _stop_button(texts, "weekly")],
    )
