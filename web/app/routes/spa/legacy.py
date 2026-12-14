"""Addresses of the removed classic pages.

Bookmarks, old emails and browser history still open them; each one leads to
its page in the /app interface.
"""

from flask import Blueprint, redirect, url_for

legacy_pages_bp = Blueprint("legacy_pages", __name__)

OLD_PAGES = {
    "/dashboard/": "dashboard",
    "/training/": "training",
    "/training_plan/": "training",
    "/plan/view": "training",
    "/training_explanation/": "how-it-works",
    "/nutrition/": "nutrition",
    "/recovery/": "recovery",
    "/profile/": "profile",
    "/profile/account": "settings",
    "/equipment/": "dashboard",
    "/questionnaire/": "dashboard",
    "/assessment/": "dashboard",
    "/tracker/": "dashboard",
    "/premium": "dashboard",
}


def _to_app(page):
    def old_page():
        return redirect(url_for("spa_pages.shell", page=page))

    return old_page


# One endpoint per address: rules sharing an endpoint and a "page" default would
# make Werkzeug redirect each address to the first rule with the same page.
for _path, _page in OLD_PAGES.items():
    legacy_pages_bp.add_url_rule(
        _path,
        endpoint=_path.strip("/").replace("/", "_"),
        view_func=_to_app(_page),
        strict_slashes=False,
    )
