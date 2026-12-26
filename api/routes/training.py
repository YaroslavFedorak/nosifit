from functools import lru_cache

from flask import Blueprint, abort, jsonify, request, current_app
from flask_login import login_required, current_user
from backend.app.training.exercises.prescription import (
    accepts_load,
    build_entry,
    is_duration_exercise,
    is_per_side,
    measurement_type_of,
    performed_values,
    serialize_entry,
)
from backend.app.services.training import (
    catalog_service,
    performance_service,
    plan_builder,
    plan_days,
    plan_service,
    setup_service,
)
from backend.app.services.training.model import repository as model_repository
from backend.app.utils import clock
from backend.app.services.training.exercise_search import search_exercises
from backend.app.services.training.session_service import TrainingSessionService
from backend.app.services.training.model import TrainingModelService, build_recommendations
from backend.app.services.recovery import SnapshotService
import datetime as dt

from werkzeug.exceptions import BadRequest, HTTPException

from backend.app.utils.validation import ValidationError, as_db_id, bounded_number
from backend.app.services.training.validation import (
    check_set_entries as _check_set_entries,
    clean_client_key as _clean_client_key,
    clean_exercise_id as _clean_exercise_id,
    clean_fatigue as _clean_fatigue,
    clean_reps as _clean_reps,
    clean_set_data as _clean_set_data,
    merge_repeated_exercises,
    rir_from_rpe,
)
from shared.i18n import DEFAULT_LOCALE, SUPPORTED_LOCALES, load_translation

# The calendar day is the application's (APP_TIMEZONE, see utils/clock.py), the
# same one nutrition, the dashboard and the weekly plan use.
def _local_now():
    return clock.now()


def _local_today():
    return clock.today()


_local_date = clock.local_date


training_api_bp = Blueprint("training_api", __name__, url_prefix="/api/training")


def _error(e):
    if isinstance(e, HTTPException):  # 404 from abort, 400 from bad JSON
        raise e
    if isinstance(e, ValidationError):
        return jsonify({"error": "invalid_input", "message": str(e)}), 400
    current_app.logger.exception("API error")
    # Exception text can contain SQL and internals; it stays in the log.
    return jsonify({"error": "internal_server_error"}), 500


MAX_PLANS_PER_USER = 50
MAX_PLAN_NAME_LENGTH = 100
MAX_EXERCISES_PER_DAY = 40
MAX_EXERCISE_PAGE = 1000
HEATMAP_YEARS = (2000, 2100)
PLAN_DAY_KEYS = {"mon", "tue", "wed", "thu", "fri", "sat", "sun"}


def _clean_plan_name(value, default):
    if value is None:
        return default
    if not isinstance(value, str) or not value.strip():
        raise ValidationError("name must be text")
    return value.strip()[:MAX_PLAN_NAME_LENGTH]


def _json_body():
    data = request.get_json(silent=True)
    if data is None:
        return {}
    if not isinstance(data, dict):
        raise BadRequest("JSON object expected")
    return data


def _today_key():
    return ["mon", "tue", "wed", "thu", "fri", "sat", "sun"][_local_today().weekday()]


def _plan_entry(exercise, item):
    return build_entry(
        exercise,
        sets=item.get("sets"),
        reps=item.get("reps"),
        duration_sec=item.get("duration_sec"),
        load=item.get("load"),
    )


def _session_entry(exercise, session_exercise):
    entry = build_entry(
        exercise,
        reps=session_exercise.reps_done or session_exercise.reps_planned,
        duration_sec=(
            session_exercise.duration_sec_done
            or session_exercise.duration_sec_planned
        ),
        load=session_exercise.load_done or session_exercise.load_planned,
    )
    entry["sets"] = session_exercise.sets_done or session_exercise.sets_planned or 0
    return entry


def _plan_days_struct(raw, existing=None):
    """Clean the days of a plan request.

    ``existing`` are the days already saved. A client that sends a day
    without ``location`` or ``equipment`` (an older editor sends bare lists)
    leaves them as they were; ``null`` clears them.
    """
    if not isinstance(raw, dict):
        raise ValidationError("days must be an object")

    result = {}
    for key, items in raw.items():
        if key not in PLAN_DAY_KEYS:
            raise ValidationError("unknown day")

        saved = (existing or {}).get(key)
        saved = saved if isinstance(saved, dict) else {}
        sent = items if isinstance(items, dict) else {}
        location = plan_days.clean_location(
            sent["location"] if "location" in sent else saved.get("location")
        )
        equipment = plan_days.clean_equipment(
            sent["equipment"] if "equipment" in sent else saved.get("equipment")
        )
        if isinstance(items, dict):
            items = items.get("exercises")
        # Only a day with an explicit equipment list is checked: nothing else
        # says what is available that day.
        available = (
            plan_days.available_equipment(location, equipment)
            if equipment is not None
            else None
        )

        if not isinstance(items, list) or len(items) > MAX_EXERCISES_PER_DAY:
            raise ValidationError("too many exercises in a day")

        day_ex = []
        for ex in items:
            exercise = ex.get("exercise") if isinstance(ex, dict) else None
            exercise_id = exercise.get("id") if isinstance(exercise, dict) else None
            if isinstance(exercise_id, bool) or not isinstance(exercise_id, (str, int)):
                continue
            obj = catalog_service.exercise_by_id(exercise_id)
            if not obj:
                continue

            missing = plan_days.missing_equipment(obj.equipment or [], available)
            if missing:
                raise ValidationError(
                    f"{obj.name} needs equipment that is not available that day: "
                    + ", ".join(missing)
                )

            day_ex.append(
                serialize_entry(
                    obj,
                    _plan_entry(
                        obj,
                        {
                            "sets": bounded_number(
                                ex.get("sets"), 1, 20, integer=True
                            ),
                            "reps": _clean_reps(ex.get("reps")),
                            "duration_sec": bounded_number(
                                ex.get("duration_sec"), 1, 3600, integer=True
                            ),
                            "load": bounded_number(ex.get("load"), 0, 2000),
                        },
                    ),
                )
            )

        result[key] = {"exercises": day_ex}
        if location is not None:
            result[key]["location"] = location
        if equipment is not None:
            result[key]["equipment"] = equipment

    return result


@training_api_bp.route("/muscles")
@login_required
def muscles():
    try:
        return jsonify([m.to_dict() for m in catalog_service.list_muscles()])
    except Exception as e:
        return _error(e)


@training_api_bp.route("/equipment")
@login_required
def equipment():
    try:
        return jsonify([e.to_dict() for e in catalog_service.list_equipment()])
    except Exception as e:
        return _error(e)


@training_api_bp.route("/exercises")
@login_required
def exercises():
    try:
        page = _bounded_arg("page", 1, 1, MAX_EXERCISE_PAGE)
        per_page = _bounded_arg("per_page", 50, 1, 100)
        items = catalog_service.find_exercises(
            muscle=request.args.get("muscle"),
            equipment=request.args.get("equipment"),
            name=request.args.get("q"),
            page=page,
            per_page=per_page,
        )

        return jsonify(
            {
                "items": [ex.to_dict() for ex in items.items],
                "page": page,
                "per_page": per_page,
                "total": items.total,
            }
        )
    except Exception as e:
        return _error(e)


SEARCH_LIMIT_MAX = 20
RECENT_LIMIT_MAX = 20
HISTORY_LIMIT_MAX = 60


def _request_locale():
    locale = request.args.get("locale") or DEFAULT_LOCALE
    return locale if locale in SUPPORTED_LOCALES else DEFAULT_LOCALE


@lru_cache(maxsize=len(SUPPORTED_LOCALES))
def _exercise_names(locale):
    """slug -> exercise name in ``locale`` (falls back to English)."""
    return {
        slug: item["name"]
        for slug, item in load_translation(locale, "exercises").items()
        if isinstance(item, dict) and isinstance(item.get("name"), str)
    }


def _bounded_arg(name, default, low, high):
    value = request.args.get(name, default, type=int)
    return default if value is None else max(low, min(value, high))


def _exercise_brief(exercise, names):
    return {
        "id": exercise.id,
        "slug": exercise.slug,
        "name": names.get(exercise.slug) or exercise.name,
        "measurement_type": measurement_type_of(exercise),
        "load_type": exercise.load_type,
        "accepts_load": accepts_load(exercise),
        "per_side": is_per_side(exercise),
    }


def _logged_values(exercise, session_exercise):
    """What was done in one session row, in the units the client logs."""
    values = performed_values(session_exercise, exercise)
    if is_duration_exercise(exercise):
        reps = reps_count = None
        duration_sec = values["duration_sec"] or None
    else:
        reps = session_exercise.reps_done or session_exercise.reps_planned or None
        reps_count = values["reps"] or None
        duration_sec = None
    return {
        "sets": values["sets"],
        "reps": reps,
        "reps_count": reps_count,
        "duration_sec": duration_sec,
        "load": values["load"] or None,
        "rir": rir_from_rpe(session_exercise.rpe),
        # As stored, so a client re-sending the workout keeps it exact.
        "rpe": session_exercise.rpe,
        "set_entries": _set_entries(session_exercise, values, duration_sec, reps_count),
    }


def _set_entries(session_exercise, values, duration_sec, reps_count):
    """Logged sets; rows saved before sets were stored repeat one set."""
    if session_exercise.set_entries:
        return session_exercise.set_entries
    load = values["load"] or 0.0
    if duration_sec:
        one = {"duration_sec": duration_sec, "load": load}
    elif reps_count:
        one = {"reps": reps_count, "load": load}
    else:
        return []
    return [dict(one) for _ in range(values["sets"] or 0)]


def _today_utc_bounds():
    today = _local_today()
    start = dt.datetime.combine(today, dt.time.min, tzinfo=clock.app_timezone())
    end = dt.datetime.combine(today + dt.timedelta(days=1), dt.time.min, tzinfo=clock.app_timezone())
    return (
        start.astimezone(dt.timezone.utc).replace(tzinfo=None),
        end.astimezone(dt.timezone.utc).replace(tzinfo=None),
    )


def _latest_session_today(user_id):
    start, end = _today_utc_bounds()
    return TrainingSessionService.latest_started_between(user_id, start, end)


def _with_last(exercises, names, user_id):
    """Brief exercise info plus what the user did last time (before today)."""
    today_session = _latest_session_today(user_id)
    last = {
        row.exercise_id: row
        for row in TrainingSessionService.last_performed(
            user_id,
            exercise_ids=[exercise.id for exercise in exercises],
            limit=len(exercises),
            exclude_session_id=today_session.id if today_session else None,
        )
    }
    return [
        {
            **_exercise_brief(exercise, names),
            "last": (
                _logged_values(exercise, last[exercise.id]) if exercise.id in last else None
            ),
        }
        for exercise in exercises
    ]


@training_api_bp.route("/exercises/search")
@login_required
def search_exercise_catalog():
    """Exercises matching ``q`` by localized name, English name or slug,
    with typo tolerance. Exercises the user has done rank first."""
    try:
        query = (request.args.get("q") or "").strip()
        limit = _bounded_arg("limit", 8, 1, SEARCH_LIMIT_MAX)
        offset = _bounded_arg("offset", 0, 0, 1000)
        if not query:
            return jsonify({"items": [], "query": "", "has_more": False})

        names = _exercise_names(_request_locale())
        done_ids = catalog_service.exercise_ids_done_by(current_user.id)
        found = search_exercises(
            catalog_service.catalog_snapshot(),
            names,
            query,
            limit=limit + 1,
            offset=offset,
            done_ids=done_ids,
        )
        return jsonify(
            {
                "items": _with_last(found[:limit], names, current_user.id),
                "query": query,
                "has_more": len(found) > limit,
            }
        )
    except Exception as e:
        return _error(e)


@training_api_bp.route("/exercises/recent")
@login_required
def recent_exercises():
    """Exercises the user did most recently (before today), newest first."""
    try:
        limit = _bounded_arg("limit", 8, 1, RECENT_LIMIT_MAX)
        today_session = _latest_session_today(current_user.id)
        rows = TrainingSessionService.last_performed(
            current_user.id,
            limit=limit,
            exclude_session_id=today_session.id if today_session else None,
        )
        catalog = catalog_service.exercises_by_id(row.exercise_id for row in rows)
        names = _exercise_names(_request_locale())
        return jsonify(
            {
                "items": [
                    {
                        **_exercise_brief(catalog[row.exercise_id], names),
                        "last": _logged_values(catalog[row.exercise_id], row),
                    }
                    for row in rows
                    if row.exercise_id in catalog
                ]
            }
        )
    except Exception as e:
        return _error(e)


def _best_set(entries):
    """The heaviest set, the longer one of equals; None when nothing was done."""
    return max(
        (entry for entry in entries if entry.get("reps") or entry.get("duration_sec")),
        key=lambda entry: (
            entry.get("load") or 0,
            entry.get("reps") or entry.get("duration_sec") or 0,
        ),
        default=None,
    )


@training_api_bp.route("/exercises/<exercise_id>/history")
@login_required
def exercise_history(exercise_id):
    """The user's past days with one exercise, newest first, and the best set.

    ``previous_best`` leaves today out, so a client can tell a new record.
    """
    try:
        exercise_id = _clean_exercise_id(exercise_id)
        exercise = catalog_service.exercises_by_id([exercise_id])[exercise_id]

        limit = _bounded_arg("limit", 12, 1, HISTORY_LIMIT_MAX)
        today = _local_today()
        days = {}
        for row, started_at in TrainingSessionService.exercise_rows(current_user.id, exercise_id):
            entries = _logged_values(exercise, row)["set_entries"]
            if entries:
                days.setdefault(_local_date(started_at), []).extend(entries)

        return jsonify(
            {
                "exercise": _exercise_brief(exercise, _exercise_names(_request_locale())),
                "days": [
                    {
                        "date": day.isoformat(),
                        "is_today": day == today,
                        "set_entries": entries,
                        "best": _best_set(entries),
                    }
                    for day, entries in list(days.items())[:limit]
                ],
                "best": _best_set(entry for entries in days.values() for entry in entries),
                "previous_best": _best_set(
                    entry for day, entries in days.items() if day != today for entry in entries
                ),
            }
        )
    except Exception as e:
        return _error(e)


@training_api_bp.route("/sessions/today")
@login_required
def today_logged_session():
    """The user's latest session started today (server calendar), if any.

    Clients edit it by sending the whole list to /sessions/complete with its
    ``id`` as ``session_id``.
    """
    try:
        session = _latest_session_today(current_user.id)
        if session is None:
            return jsonify({"session": None})

        rows = sorted(session.exercises, key=lambda row: row.id)
        catalog = catalog_service.exercises_by_id(row.exercise_id for row in rows)
        names = _exercise_names(_request_locale())
        exercises = [
            {
                **_exercise_brief(catalog[row.exercise_id], names),
                **_logged_values(catalog[row.exercise_id], row),
            }
            for row in rows
            if row.exercise_id in catalog
        ]
        return jsonify(
            {
                "session": {
                    "id": session.id,
                    "date": _local_date(session.started_at).isoformat(),
                    "status": session.status,
                    "exercises": exercises,
                    "totals": {
                        "exercises": len(exercises),
                        "sets": sum(item["sets"] for item in exercises),
                    },
                }
            }
        )
    except Exception as e:
        return _error(e)


def _active_session_items(session):
    catalog = catalog_service.exercises_by_id({row.exercise_id for row in session.exercises})
    return [
        {"exercise": catalog[row.exercise_id], "entry": _session_entry(catalog[row.exercise_id], row)}
        for row in session.exercises
        if row.exercise_id in catalog
    ]


def _planned_items_today(plan):
    """Today's exercises of a plan; a plan without today falls back to its first day."""
    days = plan.days or {}
    key = _today_key() if days.get(_today_key()) else next(iter(days), None)
    planned = [
        item
        for item in plan_service.day_exercises(plan, key)
        if isinstance(item, dict) and isinstance(item.get("exercise"), dict)
    ]
    catalog = catalog_service.exercises_by_id({item["exercise"].get("id") for item in planned})
    return [
        {
            "exercise": catalog[item["exercise"].get("id")],
            "entry": _plan_entry(catalog[item["exercise"].get("id")], item),
        }
        for item in planned
        if item["exercise"].get("id") in catalog
    ]


@training_api_bp.route("/today")
@login_required
def today():
    try:
        active = TrainingSessionService.active_session(current_user.id)

        prefs = performance_service.training_preferences(current_user.id)
        avoid = [
            k.split("injury_")[1]
            for k, v in prefs.items()
            if k.startswith("injury_") and v == "true"
        ]
        no_eq = [
            s.strip().lower()
            for s in (prefs.get("no_equipment") or "").split(",")
            if s.strip()
        ]

        payload = {
            "sessionId": None,
            "title": None,
            "exercises": [],
            "muscles": {},
            "plan": [],
        }
        exercises_raw = []

        if active:
            payload["sessionId"] = str(active.id)
            payload["title"] = "Активна сесія"
            exercises_raw = _active_session_items(active)
        else:
            plan = plan_service.active_plan(current_user.id)
            if not plan or not plan.days:
                return jsonify(payload)

            exercises_raw = _planned_items_today(plan)
            payload["title"] = "Рекомендована сесія"
            payload["plan"] = [{"id": plan.id, "name": plan.name}]

        filtered = []
        for item in exercises_raw:
            ex = item["exercise"]
            muscles_all = (ex.muscles_primary or []) + (ex.muscles_secondary or [])
            if any(m.lower() in avoid for m in muscles_all):
                continue
            eq_list = ex.equipment or []
            if no_eq and any(e.lower() in no_eq for e in eq_list):
                continue
            filtered.append(item)

        muscles = {}
        for item in filtered:
            ex = item["exercise"]
            muscles_all = (ex.muscles_primary or []) + (ex.muscles_secondary or [])
            per = 100 / len(muscles_all) if muscles_all else 0
            for m in muscles_all:
                muscles[m] = muscles.get(m, 0) + per

        total = sum(muscles.values()) or 1
        payload["muscles"] = {k: round(v / total, 3) for k, v in muscles.items()}
        payload["exercises"] = [
            serialize_entry(item["exercise"], item["entry"]) for item in filtered
        ]

        return jsonify(payload)
    except Exception as e:
        return _error(e)


@training_api_bp.route("/today-session")
@login_required
def today_session():
    try:
        active = TrainingSessionService.active_session(current_user.id)

        plan = None if active else plan_service.active_plan(current_user.id)
        if active:
            items = _active_session_items(active)
        elif plan:
            items = _planned_items_today(plan)
        else:
            items = []

        return jsonify(
            {"exercises": [serialize_entry(item["exercise"], item["entry"]) for item in items]}
        )
    except Exception as e:
        return _error(e)


@training_api_bp.route("/heatmap")
@login_required
def heatmap():
    try:
        year = bounded_number(
            request.args.get("year", _local_today().year), *HEATMAP_YEARS, integer=True, allow_none=False
        )
        start = dt.date(year, 1, 1)
        end = dt.date(year, 12, 31)

        utc_start, _ = clock.day_bounds_utc(start)
        _, utc_end = clock.day_bounds_utc(end)

        today = _local_today()
        calendar = [start + dt.timedelta(days=i) for i in range((end - start).days + 1)]
        stress = TrainingModelService.stress_days(
            current_user.id,
            [d for d in calendar if d <= today],
            _local_date,
            utc_start,
            utc_end,
        )

        days = []
        for d in calendar:
            item = stress.get(d) or {}
            days.append(
                {
                    "date": d.strftime("%Y-%m-%d"),
                    "sets": item.get("sets", 0),
                    "hard_sets": item.get("hard_sets", 0.0),
                    "session_training_stress_proxy": item.get(
                        "session_training_stress_proxy", 0.0
                    ),
                    "intensity_percent": item.get("intensity_percent", 0),
                    "is_today": d == today,
                }
            )

        return jsonify({"days": days})
    except Exception as e:
        return _error(e)


@training_api_bp.route("/plans", methods=["GET"])
@login_required
def plans():
    try:
        return jsonify([p.to_dict() for p in plan_service.list_plans(current_user.id)])
    except Exception as e:
        return _error(e)


@training_api_bp.route("/plans", methods=["POST"])
@login_required
def create_plan():
    try:
        data = _json_body()

        if plan_service.count_plans(current_user.id) >= MAX_PLANS_PER_USER:
            return jsonify({"error": "too_many_plans"}), 400

        plan = plan_service.create_plan(
            current_user.id,
            name=_clean_plan_name(data.get("name"), "Plan"),
            is_active=data.get("is_active") is True,
            days=_plan_days_struct(data.get("days", {})),
        )
        return jsonify(plan.to_dict())
    except Exception as e:
        return _error(e)


@training_api_bp.route("/plans/<int:plan_id>", methods=["PUT"])
@login_required
def update_plan(plan_id):
    try:
        plan = plan_service.plan_for_user(plan_id, current_user.id)
        if plan is None:
            abort(404)
        data = _json_body()

        # Days missing from the request stay as they are; a day is cleared by
        # sending it with no exercises.
        days = dict(plan.days or {})
        if "days" in data:
            days.update(_plan_days_struct(data["days"], days))

        plan_service.save_plan(
            plan,
            name=_clean_plan_name(data.get("name"), plan.name),
            days=days,
            make_active=data.get("is_active", plan.is_active) is True,
        )
        return jsonify(plan.to_dict())
    except Exception as e:
        return _error(e)


@training_api_bp.route("/plans/<int:plan_id>", methods=["DELETE"])
@login_required
def delete_plan(plan_id):
    try:
        plan = plan_service.plan_for_user(plan_id, current_user.id)
        if plan is None:
            abort(404)
        plan_service.delete_plan(plan)
        return jsonify({"status": "ok"})
    except Exception as e:
        return _error(e)


def _generation_settings(raw):
    if raw is None:
        return {}
    if not isinstance(raw, dict) or any(not isinstance(v, dict) for v in raw.values()):
        raise ValidationError("days must map weekdays to {location, equipment}")
    return raw


@training_api_bp.route("/plans/generate", methods=["POST"])
@login_required
def generate_plan():
    """A recommended weekly plan as an unsaved draft.

    Plain rules of the training model, no external service. The client edits the
    draft and saves it through the ordinary plan routes.
    """
    try:
        data = _json_body()
        context = model_repository.load_context(current_user)
        week = plan_builder.build_week(
            context,
            model_repository.load_catalog(),
            training_days=data.get("training_days"),
            day_settings=_generation_settings(data.get("days")),
            owned_equipment=model_repository.load_equipment_slugs(current_user.id),
        )
        draft = week.to_payload()
        draft["days"] = _plan_days_struct(draft["days"])
        draft["injuries"] = sorted(context.injuries)
        return jsonify(draft)
    except Exception as e:
        return _error(e)


@training_api_bp.route("/setup", methods=["GET"])
@login_required
def training_setup():
    """The equipment the user owns and the body areas to spare."""
    try:
        return jsonify(setup_service.read(current_user.id))
    except Exception as e:
        return _error(e)


@training_api_bp.route("/setup", methods=["PUT"])
@login_required
def save_training_setup():
    """Replaces the owned equipment and the injured body areas."""
    try:
        data = _json_body()
        return jsonify(setup_service.save(current_user.id, data.get("equipment"), data.get("injuries")))
    except Exception as e:
        return _error(e)


@training_api_bp.route("/plans/<int:plan_id>/week")
@login_required
def plan_week(plan_id):
    try:
        plan = plan_service.plan_for_user(plan_id, current_user.id)
        if plan is None:
            abort(404)
        return jsonify(plan_service.week_status(plan, clock.today()))
    except Exception as e:
        return _error(e)


@training_api_bp.route("/plans/<int:plan_id>/days/<day>/complete", methods=["POST"])
@login_required
def complete_plan_day(plan_id, day):
    """Mark the planned workout of a weekday of the current week as done.

    Repeating the request is safe: it returns the session made the first time.
    """
    try:
        plan = plan_service.plan_for_user(plan_id, current_user.id)
        if plan is None or day not in plan_days.WEEKDAYS:
            abort(404)

        # The plan's calendar follows the application clock (APP_TIMEZONE) like
        # nutrition and the dashboard do.
        today = clock.today()
        day_date = plan_service.week_start(today) + dt.timedelta(
            days=plan_days.WEEKDAYS.index(day)
        )
        if day_date > today:
            return jsonify({"error": "day_in_future"}), 409
        if day_date == today:
            performed_at = clock.now().astimezone(dt.timezone.utc).replace(tzinfo=None)
        else:
            performed_at = clock.noon_utc(day_date)

        try:
            session, created = plan_service.complete_day(plan, day, day_date, performed_at)
        except plan_service.PlanConflict as conflict:
            return jsonify({"error": conflict.code}), 409
        SnapshotService().refresh_training_scores(current_user.id, day_date)
        return jsonify(
            {
                "status": "ok",
                "completed": True,
                "already_completed": not created,
                "session_id": session.id,
                "date": day_date.isoformat(),
            }
        )
    except Exception as e:
        return _error(e)


def _workout_day(raw):
    """The day a workout is saved for: today unless the client names a past one."""
    today = _local_today()
    if raw is None:
        return today
    try:
        day = dt.date.fromisoformat(raw)
    except (TypeError, ValueError):
        raise ValidationError("date must be YYYY-MM-DD") from None
    if day > today:
        raise ValidationError("date out of range")
    return day


def _saved_workout(session_id, day):
    """The user's session of ``day`` that the client saves over, if any.

    Anything else (another user's id, a session of another day, garbage) is
    not found.
    """
    session_id = as_db_id(session_id)
    if session_id is None:
        return None
    session = TrainingSessionService.session_to_replace(current_user.id, id=session_id)
    if session is None or session.started_at is None:
        return None
    if _local_date(session.started_at) != day:
        return None
    return session


def _completed_session_payload(session, summary):
    day = _local_date(session.started_at)
    return {
        "id": session.id,
        "date": day.isoformat(),
        "is_today": day == _local_today(),
        "rpe_avg": session.rpe_avg,
        "hard_sets": summary["hard_sets"],
        "session_training_stress_proxy": summary["session_training_stress_proxy"],
        "volume_load_kg": summary["volume_load_kg"],
        "muscle_sets": summary["muscle_sets"],
    }


def _listed_exercise_ids(items):
    ids = set()
    for item in items:
        exercise = item.get("exercise") if isinstance(item, dict) else None
        exercise_id = exercise.get("id") if isinstance(exercise, dict) else None
        if isinstance(exercise_id, (str, int)) and not isinstance(exercise_id, bool):
            ids.add(str(exercise_id).strip())
    return ids


def _empty_session_payload(deleted):
    return {
        "id": None,
        "deleted": deleted,
        "rpe_avg": None,
        "hard_sets": 0.0,
        "session_training_stress_proxy": 0.0,
        "volume_load_kg": 0.0,
        "muscle_sets": {},
    }


@training_api_bp.route("/sessions/complete", methods=["POST"])
@login_required
def complete_session():
    """Save a whole workout: today's or, with ``date``, that of a past day.

    A new one sent again under the same ``client_key`` updates the session the
    first try has made.
    """
    try:
        data = _json_body()
        fatigue_before = _clean_fatigue(data.get("fatigue_before"))
        fatigue_after = _clean_fatigue(data.get("fatigue_after"))
        client_key = _clean_client_key(data.get("client_key"))

        raw = data.get("exercises", [])
        if isinstance(raw, dict):
            raw = [item for values in raw.values() if isinstance(values, list) for item in values]
        if not isinstance(raw, list) or len(raw) > 100:
            raise ValidationError("exercises must be a list of at most 100 items")

        # Loaded together: the check of each item below finds them in the session.
        catalog = catalog_service.exercises_by_id(_listed_exercise_ids(raw))  # noqa: F841

        exercises = []
        for item in raw:
            exercise_data = item.get("exercise") if isinstance(item, dict) else None
            exercise_id = exercise_data.get("id") if isinstance(exercise_data, dict) else None
            if not exercise_id:
                continue
            exercise_id = _clean_exercise_id(exercise_id)
            exercises.append(
                (
                    exercise_id,
                    _check_set_entries(
                        exercise_id,
                        _clean_set_data(
                            {
                                "sets_done": item.get("sets"),
                                "reps_done": item.get("reps"),
                                "duration_sec_done": item.get("duration_sec"),
                                "load_done": item.get("load"),
                                "rpe": item.get("rpe"),
                                **({"rir": item["rir"]} if "rir" in item else {}),
                                "set_entries": item.get("set_entries"),
                            }
                        ),
                    ),
                )
            )
        exercises = merge_repeated_exercises(exercises)

        day = _workout_day(data.get("date"))
        past = day < _local_today()
        saved = _saved_workout(data.get("session_id"), day)
        if saved is None and data.get("session_id") is not None and (past or data.get("strict") is True):
            # Strict clients (the Telegram bot) and corrections of a past day
            # edit one known session; a stale id (another day, deleted) must
            # not start a new one with its exercises.
            return jsonify({"error": "session_not_found"}), 404
        if saved is None and client_key is not None:
            saved = TrainingSessionService.session_to_replace(current_user.id, client_key=client_key)
            if saved is not None and _local_date(saved.started_at) != day:
                if data.get("date") is not None:
                    return jsonify({"error": "session_not_found"}), 404
                # Repeated after midnight, it still belongs to the day it started on.
                day, past = _local_date(saved.started_at), True
        if not exercises:
            # Deleting the last exercise removes the session; an empty save
            # never creates one.
            if saved is not None:
                TrainingSessionService.delete_session(saved)
                SnapshotService().refresh_training_scores(current_user.id, day)
            return jsonify(_empty_session_payload(deleted=saved is not None))
        if saved is None and not clock.can_be_logged(day):
            raise ValidationError("date out of range")

        session, summary = TrainingSessionService.save_workout(
            current_user,
            exercises,
            session=saved,
            fatigue_before=fatigue_before,
            fatigue_after=fatigue_after,
            past_day=day if past else None,
            client_key=client_key,
        )
        payload = _completed_session_payload(session, summary)
        SnapshotService().refresh_training_scores(current_user.id, day)
        return jsonify(payload)

    except Exception as e:
        return _error(e)


@training_api_bp.route(
    "/sessions/<int:session_id>/exercise/<exercise_id>", methods=["POST"]
)
@login_required
def update_session_exercise(session_id, exercise_id):
    try:
        exercise_id = _clean_exercise_id(exercise_id)
        data = _check_set_entries(exercise_id, _clean_set_data(_json_body()))

        session = TrainingSessionService.active_session_for_user(session_id, current_user.id)
        if session is None:
            abort(404)

        se = TrainingSessionService.update_exercise(session, exercise_id, data)

        return jsonify(
            {
                "status": "ok",
                "exercise_id": exercise_id,
                "sets_done": se.sets_done,
                "reps_done": se.reps_done,
                "duration_sec_done": se.duration_sec_done,
                "load_done": se.load_done,
                "rpe": se.rpe,
            }
        )
    except Exception as e:
        return _error(e)


@training_api_bp.route("/sessions/start", methods=["POST"])
@login_required
def start_session():
    try:
        data = _json_body()
        fatigue_before = _clean_fatigue(data.get("fatigue_before"))

        existing = TrainingSessionService.active_session(current_user.id)
        if existing:
            return jsonify({"id": existing.id})

        session = TrainingSessionService.start_session(
            current_user, fatigue_before=fatigue_before
        )

        return jsonify({"id": session.id})
    except Exception as e:
        return _error(e)


@training_api_bp.route("/sessions/<int:session_id>/finish", methods=["POST"])
@login_required
def finish_session(session_id):
    try:
        data = _json_body()
        fatigue_after = _clean_fatigue(data.get("fatigue_after"))

        session = TrainingSessionService.active_session_for_user(session_id, current_user.id)
        if session is None:
            abort(404)

        TrainingSessionService.finish_session(session, fatigue_after)

        return jsonify({"status": "ok", "id": session.id})
    except Exception as e:
        return _error(e)


@training_api_bp.route("/day/<date>")
@login_required
def day_details(date):
    try:
        try:
            target = dt.datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            raise ValidationError("date must be YYYY-MM-DD") from None

        utc_start, utc_end = clock.day_bounds_utc(target)

        sessions = TrainingSessionService.sessions_started_within(
            current_user.id, utc_start, utc_end
        )

        sessions = list(sessions)
        catalog = catalog_service.exercises_by_id(
            {ex.exercise_id for s in sessions for ex in s.exercises}
        )

        result = []
        for s in sessions:
            exercises = []
            for ex in sorted(s.exercises, key=lambda row: row.id):
                obj = catalog.get(ex.exercise_id)
                if obj:
                    duration = is_duration_exercise(obj)
                    exercises.append(
                        {
                            "id": obj.id,
                            "name": obj.name,
                            "slug": obj.slug,
                            "measurement_type": measurement_type_of(obj),
                            "sets": ex.sets_done or ex.sets_planned,
                            "reps": (
                                None if duration else ex.reps_done or ex.reps_planned
                            ),
                            "duration_sec": (
                                ex.duration_sec_done or ex.duration_sec_planned
                                if duration
                                else None
                            ),
                            "per_side": is_per_side(obj),
                            "load": ex.load_done or ex.load_planned,
                            "accepts_load": accepts_load(obj),
                            "rpe": ex.rpe,
                            "set_entries": _logged_values(obj, ex)["set_entries"],
                        }
                    )

            result.append(
                {
                    "session_id": s.id,
                    "fatigue_before": s.fatigue_before,
                    "fatigue_after": s.fatigue_after,
                    "exercises": exercises,
                }
            )

        return jsonify({"sessions": result})
    except Exception as e:
        return _error(e)


@training_api_bp.route("/analytics")
@login_required
def analytics():
    try:
        result = {
            "weekly_sets": TrainingModelService.weekly_sets(
                current_user,
                _local_today(),
                _local_date,
                dt.datetime.utcnow(),
            ),
        }

        return jsonify(result)

    except Exception as e:
        return _error(e)


@training_api_bp.route("/recommendations")
@login_required
def recommendations():
    try:
        result = build_recommendations(
            user=current_user,
            target_day=_local_today(),
        )

        return jsonify(result)
    except Exception as e:
        return _error(e)
