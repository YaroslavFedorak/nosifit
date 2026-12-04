"""POST /funnel: the onboarding screens count themselves (backend/app/services/funnel.py)."""

from flask import Blueprint, jsonify, request
from flask_login import current_user

from backend.app.services import funnel
from backend.app.utils.client_ip import client_ip
from backend.app.utils.rate_limit import hit_limit

funnel_bp = Blueprint("funnel", __name__)

# A whole onboarding is 14 screens; this leaves room for a few restarts.
LIMIT_PER_IP = (100, 3600)


@funnel_bp.post("/funnel")
def count():
    data = request.get_json(silent=True)
    step = data.get("step") if isinstance(data, dict) else None
    if not isinstance(step, str) or step not in funnel.STEPS or step == "landing":
        return jsonify({"error": "invalid_step"}), 400
    if not current_user.is_authenticated and not hit_limit("funnel-ip", client_ip(), *LIMIT_PER_IP):
        funnel.count_step(step)
    return "", 204
