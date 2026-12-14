from functools import wraps
from flask import jsonify
from flask_login import current_user, login_required as flask_login_required


def api_premium_required(f):
    """For API routes open only to Premium accounts: 401 signed out, 403 without Premium."""

    @wraps(f)
    @flask_login_required
    def wrapper(*args, **kwargs):
        if not current_user.is_premium:
            return jsonify({"error": "premium_required"}), 403
        return f(*args, **kwargs)

    return wrapper
