from flask import Blueprint, g, jsonify, request
from flask_login import current_user, login_required

from backend.app.services import reminder_service
from backend.app.utils.validation import ValidationError

reminders_api = Blueprint("reminders_api", __name__, url_prefix="/api/reminders")


@reminders_api.route("")
@login_required
def get_reminders():
    return jsonify(reminder_service.get_reminders(current_user.id))


@reminders_api.route("/<kind>", methods=["PUT"])
@login_required
def save_reminder(kind):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "invalid_input", "message": "JSON object expected"}), 400
    locale = data.get("locale") or getattr(g, "locale", None) or "uk"
    try:
        return jsonify(reminder_service.save_reminder(current_user.id, kind, data, locale))
    except ValidationError as e:
        return jsonify({"error": "invalid_input", "message": str(e)}), 400
