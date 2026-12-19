from flask import Blueprint, redirect, render_template, url_for

public_bp = Blueprint("public", __name__)


@public_bp.route("/about")
def about():
    return render_template("public/about.html", active="about")


@public_bp.route("/contact")
def contact():
    return render_template("public/contact.html")


# Retired pages: the landing is the tour of the app and NosiFit has no paid plan.
@public_bp.route("/pricing")
def pricing():
    return redirect(url_for("root.landing"), code=301)


@public_bp.route("/demo")
def demo():
    return redirect(url_for("root.landing", _anchor="tour"), code=301)
