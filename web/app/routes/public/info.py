from flask import Blueprint, redirect, url_for

info_bp = Blueprint("info", __name__)


# The explanation now lives in the app interface, which also serves it to
# signed-out visitors.
@info_bp.route("/info")
def info_page():
    return redirect(url_for("spa_pages.shell", page="how-it-works"), code=301)
