from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from backend.app.services import steps_service
from backend.app.utils.validation import ValidationError

steps_api = Blueprint("steps_api", __name__, url_prefix="/api/steps")


def _invalid(error):
    return jsonify({"error": "invalid_input", "message": str(error)}), 400


@steps_api.route("")
@login_required
def get_steps():
    try:
        return jsonify(steps_service.steps_range(current_user.id, request.args.get("from"), request.args.get("to")))
    except ValidationError as e:
        return _invalid(e)


@steps_api.route("/<day>", methods=["PUT"])
@login_required
def set_steps(day):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "invalid_input", "message": "JSON object expected"}), 400
    try:
        return jsonify(steps_service.set_steps(current_user.id, day, data.get("steps")))
    except ValidationError as e:
        return _invalid(e)
