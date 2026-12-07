from datetime import date

from flask import Blueprint, Response, current_app, g, redirect, render_template, request, url_for
from flask_login import current_user
from markupsafe import escape

from backend.app.extensions import db
from backend.app.services import funnel
from backend.app.services.telegram_auth import clean_bot_username
from backend.app.utils.client_ip import client_ip
from backend.app.utils.rate_limit import hit_limit
from web.app.i18n.locale import DEFAULT_LOCALE, load_translation
from web.app.routes.spa.pages import app_home
from web.app.routes.public.dot_number import dot_number

root_bp = Blueprint("root", __name__, url_prefix="")

# Marks a link to the landing from inside the site (the logo, "Home"), which
# shows the landing even to a signed-in user.
HOME_PARAM = "home"


@root_bp.app_context_processor
def _landing_url():
    def landing_url():
        if current_user.is_authenticated:
            return url_for("root.landing", **{HOME_PARAM: 1})
        return url_for("root.landing")

    return {"landing_url": landing_url}


def _count_visit() -> None:
    """One landing visit per address per half hour; the page never fails over a count."""
    if request.method != "GET" or funnel.is_robot(request.headers.get("User-Agent")):
        return
    try:
        if not hit_limit("funnel-landing", client_ip(), 1, 1800):
            funnel.count_step("landing")
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Landing visit was not counted")


@root_bp.route("/")
def landing():
    # Opening the site while signed in (also from a "remember me" cookie):
    # straight to the app. The logo and "Home" links still show the landing.
    if current_user.is_authenticated and HOME_PARAM not in request.args:
        return redirect(app_home())
    if not current_user.is_authenticated:
        _count_visit()

    # The page reads ~200 keys; one dict for all of them keeps the
    # template short.
    copy = load_translation(getattr(g, "locale", DEFAULT_LOCALE), "public")

    return render_template(
        "public/landing.html",
        L=copy.get("landing", {}),
        telegram_bot=clean_bot_username(current_app.config.get("TELEGRAM_BOT_USERNAME")),
        current_year=date.today().year,
        dot_number=dot_number,
    )


# Short addresses people type from a video or a post.
@root_bp.route("/login")
def short_login():
    return redirect(url_for("auth.login"), code=301)


@root_bp.route("/register")
@root_bp.route("/signup")
def short_register():
    return redirect(url_for("auth.register"), code=301)


# Browsers and iOS ask for these at the site root, whatever the page links to.
# A temporary redirect: the static URL carries a version that changes on deploy.
@root_bp.route("/favicon.ico")
def favicon():
    return redirect(url_for("static", filename="img/brand/favicon.ico"))


@root_bp.route("/apple-touch-icon.png")
@root_bp.route("/apple-touch-icon-precomposed.png")
def apple_touch_icon():
    return redirect(url_for("static", filename="img/brand/apple-touch-icon.png"))


@root_bp.route("/robots.txt")
def robots():
    body = (
        "User-agent: *\nDisallow: /app/\nDisallow: /api/\nDisallow: /admin/\nDisallow: /auth/\n"
        f"\nSitemap: {url_for('root.sitemap', _external=True)}\n"
    )
    return Response(body, mimetype="text/plain")


SITEMAP_ENDPOINTS = (
    "root.landing",
    "public.about",
    "public.pricing",
    "public.demo",
    "public.contact",
    "legal.privacy",
)


@root_bp.route("/sitemap.xml")
def sitemap():
    urls = "".join(
        f"<url><loc>{escape(url_for(endpoint, _external=True))}</loc></url>"
        for endpoint in SITEMAP_ENDPOINTS
    )
    body = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n'
    return Response(body, mimetype="application/xml")
