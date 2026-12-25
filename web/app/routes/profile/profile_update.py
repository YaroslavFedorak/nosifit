from flask import Blueprint, current_app, jsonify, request, redirect, url_for, flash
from flask_login import login_required, current_user

from backend.app.extensions import db
from backend.app.models.nutrition.goal_history import lock_profile_writes
from backend.app.utils import clock
from backend.app.utils.validation import (
    ValidationError,
    clean_choice,
    clean_username,
    parse_account_age,
    parse_profile_number,
)

from backend.app.services.nutrition.calories_service import (
    update_user_nutrition_goals,
)
from backend.app.services.nutrition.weight_service import record_weighing

profile_update_bp = Blueprint(
    "profile_update",
    __name__,
)


def _wants_json() -> bool:
    """The /app interface asks for JSON; a plain form post gets a redirect."""
    best = request.accept_mimetypes.best_match(["text/html", "application/json"])
    return best == "application/json"


def _answer(message, category, code, status=200):
    """A flash and a redirect for the form, the same outcome as JSON for a script."""
    if _wants_json():
        if category == "success":
            # Imported here: the summary module imports this package's blueprints.
            from web.app.routes.profile.summary import account_summary

            return jsonify({"status": "ok", "account": account_summary(current_user)})
        return jsonify({"status": "error", "message": code}), status
    flash(message, category)
    return redirect(url_for("spa_pages.shell", page="profile"))


def _flag(name, current):
    """Boolean form field; a field the form did not send keeps its value."""
    if name not in request.form:
        return bool(current)
    return request.form.get(name) in ("1", "true", "on")


@profile_update_bp.route(
    "/profile/update_full",
    methods=["POST"],
)
@login_required
def update_full():
    user = current_user
    profile = user.profile

    if profile is None:
        return _answer("Не вдалося оновити профіль", "error", "no_profile", 400)

    try:
        username = clean_username(request.form.get("username"))
        if not username:
            raise ValidationError("username")

        # Email is changed only through /profile/change_email, which proves
        # ownership of the new address with a code. Accepting it here let any
        # session claim an arbitrary unregistered address.
        submitted_email = (request.form.get("email") or "").strip().lower()
        if submitted_email and submitted_email != user.email.lower():
            return _answer(
                "Щоб змінити email, скористайтеся кнопкою «Змінити email».",
                "error",
                "email_not_changed_here",
                400,
            )

        values = {
            "age": parse_account_age(request.form.get("age")),
            "height": parse_profile_number("height", request.form.get("height")),
            # Left out when nobody changed it: the form may be older than the last weighing.
            "weight": (
                parse_profile_number("weight", request.form["weight"])
                if "weight" in request.form
                else profile.weight
            ),
            "workouts_per_week": parse_profile_number(
                "workouts_per_week", request.form.get("workouts_per_week")
            ),
            "gender": clean_choice("gender", request.form.get("gender")),
            "activity": clean_choice("activity", request.form.get("activity")),
            "goal": clean_choice("goal", request.form.get("goal")),
            "experience": clean_choice("experience", request.form.get("experience")),
            "training_location": clean_choice(
                "training_location", request.form.get("training_location")
            )
            or profile.training_location
            or "home",
        }
    except ValidationError:
        return _answer("Перевірте дані профілю", "error", "invalid_profile", 400)

    try:
        weight = values["weight"]
        if weight is not None and weight != profile.weight:
            lock_profile_writes(db.session, user.id)
            record_weighing(user.id, weight, clock.today())

        user.username = username
        for field, value in values.items():
            setattr(profile, field, value)

        profile.wants_nutrition = _flag("wants_nutrition", profile.wants_nutrition)
        profile.wants_recovery = _flag("wants_recovery", profile.wants_recovery)
        profile.onboarding_completed = _flag("onboarding_completed", profile.onboarding_completed)

        # Save the updated profile first.
        db.session.commit()

        # Recalculate nutrition goals using
        # the newly saved profile parameters.
        update_user_nutrition_goals(user)

    except Exception:
        db.session.rollback()
        current_app.logger.exception("Profile update failed")
        return _answer("Не вдалося оновити профіль", "error", "save_failed", 500)

    return _answer("Профіль оновлено", "success", "ok")


@profile_update_bp.route("/profile/onboarding", methods=["POST"])
@login_required
def save_onboarding():
    """The step goal, sports and bigger days picked before sign-up or changed later."""
    from backend.app.services.nutrition.budget_service import clean_big_days
    from backend.app.utils.profile_options import SPORTS, STEPS_GOAL_RANGE
    from backend.app.utils.validation import ValidationError
    from web.app.routes.profile.summary import account_summary

    profile = current_user.profile
    if profile is None:
        return jsonify({"status": "error", "message": "no_profile"}), 400

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"status": "error", "message": "invalid"}), 400

    steps = data.get("steps_goal")
    sports = data.get("sports")
    low, high = STEPS_GOAL_RANGE
    if steps is not None and (isinstance(steps, bool) or not isinstance(steps, int) or not low <= steps <= high):
        return jsonify({"status": "error", "message": "steps_goal"}), 400
    if sports is not None and (
        not isinstance(sports, list)
        or len(sports) > len(SPORTS)
        or any(sport not in SPORTS for sport in sports)
    ):
        return jsonify({"status": "error", "message": "sports"}), 400
    if "big_days" in data:
        try:
            profile.big_days = clean_big_days(data["big_days"])
        except ValidationError:
            return jsonify({"status": "error", "message": "big_days"}), 400

    if steps is not None:
        profile.steps_goal = steps
    if sports is not None:
        # Kept in the catalogue's order, each sport once.
        profile.sports = ",".join(sport for sport in SPORTS if sport in sports) or None
    db.session.commit()
    return jsonify({"status": "ok", "account": account_summary(current_user)})
