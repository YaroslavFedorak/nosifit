"""The React interface (see frontend/), served under /app.

The classic pages are untouched. This blueprint only renders the HTML shell:
the page's language, the signed-in user and the built bundle. Everything
else the interface needs it fetches from the JSON API with the same session.
"""

import os

from flask import Blueprint, abort, current_app, g, redirect, render_template, url_for
from flask_login import current_user

from backend.app.utils.admin import is_admin
from shared.i18n import translations_version
from shared.version import app_version, release_stage
from web.app.routes.spa.bundle import page_chunks
from web.app.security import allow_barcode_scanner

spa_pages_bp = Blueprint("spa_pages", __name__, url_prefix="/app")

# Pages anyone may open; the others need a signed-in user.
PUBLIC_PAGES = frozenset({"how-it-works", "start"})
USER_PAGES = frozenset({"dashboard", "training", "nutrition", "recovery", "steps", "profile", "settings"})

BUNDLE = os.path.join("app", "assets", "app.js")


def app_home() -> str:
    """Where a signed-in user starts: Today in this interface."""
    return url_for("spa_pages.shell", page="dashboard")


def _bundle_is_built() -> bool:
    return os.path.isfile(os.path.join(current_app.static_folder, BUNDLE))


@spa_pages_bp.get("/", defaults={"page": ""})
@spa_pages_bp.get("/<path:page>")
def shell(page):
    name = page.strip("/")

    if not name:
        if current_user.is_authenticated:
            return redirect(app_home())
        return redirect(url_for("root.landing"))

    # The landing used to live here; old links and bookmarks still arrive.
    if name == "welcome":
        if current_user.is_authenticated:
            return redirect(url_for("root.landing", home=1))
        return redirect(url_for("root.landing"))

    if name not in PUBLIC_PAGES | USER_PAGES:
        abort(404)

    if name in USER_PAGES and not current_user.is_authenticated:
        return current_app.login_manager.unauthorized()

    # The onboarding leads to sign-up; an account has nothing to do there.
    if name == "start" and current_user.is_authenticated:
        return redirect(app_home())

    if not _bundle_is_built():
        abort(503, description="The interface is not built: run `npm --prefix frontend run build`.")

    user = None
    features = {}
    if current_user.is_authenticated:
        user = {"id": current_user.id, "name": current_user.username}
        # What the account may use. The API checks each one itself; this only
        # keeps the interface from offering what would be refused.
        features = {
            "plan_generation": bool(current_user.is_premium),
            # Only shows the links to the admin pages; they check access themselves.
            "admin": is_admin(current_user, current_app.config.get("ADMIN_EMAILS")),
        }

    if name in USER_PAGES:
        # The food picker, with its barcode scanner, opens from every signed-in
        # page, and moving between them never reloads the document.
        allow_barcode_scanner()

    return render_template(
        "app/spa.html",
        locale=g.locale,
        bootstrap={
            "locale": g.locale,
            "user": user,
            "features": features,
            # Part of the server texts' URL, so the browser may keep them
            # until a deploy changes them (frontend/src/i18n/server.tsx).
            "text_version": translations_version(),
            # Shown in the settings (docs/versioning.md).
            "version": app_version(),
            "stage": release_stage(),
        },
        chunks=page_chunks(current_app.static_folder, current_app.config["ASSET_VERSION"], name, g.locale),
    )
