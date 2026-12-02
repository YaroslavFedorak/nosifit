"""Private review of products that users suggested for the shared catalog.

Same access rule as the analytics: only ADMIN_EMAILS, everyone else gets 404.
Plain HTML forms, no JavaScript; the Origin check guards the POSTs.
"""

from flask import Blueprint, current_app, flash, redirect, render_template, request, url_for
from flask_login import current_user

from backend.app.services.nutrition.submission_service import (
    SubmissionError,
    approve_submission,
    pending_groups,
    recently_reviewed,
    reject_submission,
)
from web.app.routes.admin.analytics import _no_store, admin_required

admin_submissions_bp = Blueprint("admin_submissions", __name__, url_prefix="/admin")

EDITABLE_FIELDS = {
    "name": "назва",
    "brand": "бренд",
    "kcal_per_100g": "ккал",
    "protein_per_100g": "білки, г",
    "fat_per_100g": "жири, г",
    "carbs_per_100g": "вуглеводи, г",
    "fiber_per_100g": "клітковина, г",
    "sugar_per_100g": "цукор, г",
    "saturated_fat_per_100g": "насич. жири, г",
    "salt_per_100g": "сіль, г",
}

FLAG_LABELS = {
    "energy_mismatch": "калорії не сходяться з БЖВ",
    "looks_like_kj": "схоже на кДж замість ккал",
    "over_100g": "БЖВ разом понад 100 г",
    "too_dense": "понад 900 ккал на 100 г",
    "bad_name": "дивна назва",
    "disagrees": "цифри різняться між людьми",
}


@admin_submissions_bp.get("/submissions")
@admin_required
def submissions_page():
    response = current_app.make_response(render_template(
        "app/admin/submissions.html",
        groups=pending_groups(),
        reviewed=recently_reviewed(),
        flag_labels=FLAG_LABELS,
        editable_fields=EDITABLE_FIELDS,
    ))
    return _no_store(response)


@admin_submissions_bp.post("/submissions/<int:submission_id>/approve")
@admin_required
def approve(submission_id):
    overrides = None
    if request.form.get("edit") == "1":
        overrides = {field: request.form.get(field, "") for field in EDITABLE_FIELDS}
    try:
        product = approve_submission(submission_id, current_user.id, overrides)
    except SubmissionError as exc:
        flash(f"Не схвалено: {exc}", "error")
    else:
        flash(f"Додано в каталог: {product.barcode}", "success")
    return redirect(url_for("admin_submissions.submissions_page"))


@admin_submissions_bp.post("/submissions/<int:submission_id>/reject")
@admin_required
def reject(submission_id):
    try:
        reject_submission(submission_id, current_user.id, request.form.get("reason"))
    except SubmissionError as exc:
        flash(f"Не відхилено: {exc}", "error")
    else:
        flash("Заявку відхилено", "success")
    return redirect(url_for("admin_submissions.submissions_page"))
