"""POST /funnel: the landing and the onboarding screens count their visitors (backend/app/services/funnel.py)."""

from flask import Blueprint, jsonify, request
from flask_login import current_user

from backend.app.services import funnel
from backend.app.utils.client_ip import client_ip
from backend.app.utils.rate_limit import hit_limit

funnel_bp = Blueprint("funnel", __name__)

# A whole onboarding is 14 screens; this leaves room for a few restarts.
LIMIT_PER_IP = (100, 3600)
# One landing visit per address per half hour.
LANDING_PER_IP = (1, 1800)


@funnel_bp.post("/funnel")
def count():
    data = request.get_json(silent=True)
    step = data.get("step") if isinstance(data, dict) else None
    if not isinstance(step, str) or step not in funnel.STEPS:
        return jsonify({"error": "invalid_step"}), 400
    if current_user.is_authenticated or funnel.is_robot(request.headers.get("User-Agent")):
        return "", 204
    ip = client_ip()
    if hit_limit("funnel-ip", ip, *LIMIT_PER_IP):
        return "", 204
    if step == "landing" and hit_limit("funnel-landing", ip, *LANDING_PER_IP):
        return "", 204
    funnel.count_step(step)
    return "", 204
