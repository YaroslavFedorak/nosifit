from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from backend.app.services.training import sport_service
from backend.app.utils.validation import ValidationError, as_db_id

sports_api = Blueprint("sports_api", __name__, url_prefix="/api/sports")


@sports_api.route("/<sport>/activities")
@login_required
def list_activities(sport):
    try:
        return jsonify(sport_service.activities(current_user.id, sport))
    except ValidationError as e:
        return jsonify({"error": "invalid_input", "message": str(e)}), 400


@sports_api.route("/activities", methods=["POST"])
@login_required
def add_activity():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "invalid_input", "message": "JSON object expected"}), 400
    try:
        return jsonify(sport_service.add_activity(current_user.id, data)), 201
    except ValidationError as e:
        return jsonify({"error": "invalid_input", "message": str(e)}), 400


@sports_api.route("/activities/<activity_id>", methods=["DELETE"])
@login_required
def delete_activity(activity_id):
    if not sport_service.delete_activity(current_user.id, as_db_id(activity_id)):
        return jsonify({"error": "not_found"}), 404
    return jsonify({"status": "ok"})
