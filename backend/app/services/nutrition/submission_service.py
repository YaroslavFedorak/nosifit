"""Users suggest their own barcode products for the shared catalog.

A submission copies the product's values at that moment (the user may edit or
delete the product later). Automatic checks only add ``flags`` for the
reviewer; nothing is rejected or approved automatically. An approved
submission becomes a shared catalog product (``source = "imported"``,
``data_source = "community"``, ``source_ref`` = barcode, never ``verified``),
without any link to its author.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import and_, or_
from sqlalchemy.exc import IntegrityError

from backend.app.extensions import db
from backend.app.models import Product, ProductName, ProductSubmission
from backend.app.services.nutrition import open_food_facts
from backend.app.services.nutrition.barcode import barcode_variants
from backend.app.services.nutrition.product_service import (
    OPTIONAL_NUTRIENTS,
    PRODUCT_CATEGORIES,
    REQUIRED_NUTRIENTS,
    SUPPORTED_UNITS,
    ProductServiceError,
    _check_consistency,
    _grams_per_unit,
    _nutrition_value,
    _optional_nutrition_value,
    _product_name_value,
    _text,
    MAX_BRAND_LENGTH,
)

DATA_SOURCE = "community"
MAX_REJECT_REASON_LENGTH = 200

VALUE_FIELDS = REQUIRED_NUTRIENTS + OPTIONAL_NUTRIENTS
COPIED_FIELDS = ("brand", "category", "default_unit", "grams_per_unit") + VALUE_FIELDS


class SubmissionError(ValueError):
    def __init__(self, message, code, status=400):
        super().__init__(message)
        self.code = code
        self.status = status


# --- automatic checks ---------------------------------------------------------

def _expected_kcal(values) -> float:
    # EU labels count fiber at 2 kcal/g and leave it out of carbohydrates.
    return (
        4 * values["protein_per_100g"]
        + 4 * values["carbs_per_100g"]
        + 9 * values["fat_per_100g"]
        + 2 * (values.get("fiber_per_100g") or 0)
    )


def _bad_name(name: str) -> bool:
    compact = "".join(ch for ch in name.lower() if ch.isalnum())
    return (
        len(compact) < 3
        or not any(ch.isalpha() for ch in compact)
        or len(set(compact)) == 1
    )


def check_values(values: dict, name: str, others=()) -> list[str]:
    """Flags for the reviewer. ``others`` are the other pending submissions
    for the same barcode."""
    flags = []
    kcal = values["kcal_per_100g"]
    expected = _expected_kcal(values)

    if expected >= 20 and abs(kcal / 4.184 - expected) <= 0.1 * expected:
        flags.append("looks_like_kj")
    elif abs(kcal - expected) > max(20.0, 0.15 * expected):
        flags.append("energy_mismatch")

    total = (
        values["protein_per_100g"]
        + values["fat_per_100g"]
        + values["carbs_per_100g"]
        + (values.get("fiber_per_100g") or 0)
    )
    if total > 101:
        flags.append("over_100g")

    if kcal > 900:
        flags.append("too_dense")

    if _bad_name(name):
        flags.append("bad_name")

    for other in others:
        if abs(other.kcal_per_100g - kcal) > max(5.0, 0.1 * max(kcal, other.kcal_per_100g)):
            flags.append("disagrees")
            break

    return flags


# --- submitting ---------------------------------------------------------------

def catalog_has_barcode(code: str) -> bool:
    variants = barcode_variants(code)
    return db.session.query(
        Product.query.filter(
            Product.owner_user_id.is_(None),
            or_(
                Product.barcode.in_(variants),
                and_(
                    Product.data_source == open_food_facts.PROVIDER,
                    Product.source_ref.in_(variants),
                ),
            ),
        ).exists()
    ).scalar()


def serialize_submission(submission: ProductSubmission | None) -> dict | None:
    if submission is None:
        return None
    return {
        "id": submission.id,
        "status": submission.status,
        "barcode": submission.barcode,
        "created_at": submission.created_at.isoformat(timespec="seconds") + "Z",
        "reviewed_at": (
            submission.reviewed_at.isoformat(timespec="seconds") + "Z"
            if submission.reviewed_at else None
        ),
        "reject_reason": submission.reject_reason if submission.status == "rejected" else None,
    }


def _own_product(user_id, product_id):
    return Product.query.filter(
        Product.id == product_id,
        Product.owner_user_id == user_id,
        Product.is_active.is_(True),
    ).first()


def _primary_name(product) -> ProductName | None:
    return min(product.names, key=lambda name: name.id, default=None)


def _pending(user_id, barcode):
    return ProductSubmission.query.filter_by(
        user_id=user_id, barcode=barcode, status="pending"
    ).first()


def _fill(submission, product, name: ProductName):
    submission.product_id = product.id
    submission.name = name.name
    submission.locale = name.locale
    for field in COPIED_FIELDS:
        setattr(submission, field, getattr(product, field))
    others = ProductSubmission.query.filter(
        ProductSubmission.barcode == submission.barcode,
        ProductSubmission.status == "pending",
        ProductSubmission.user_id != submission.user_id,
    ).all()
    values = {field: getattr(product, field) for field in VALUE_FIELDS}
    submission.flags = check_values(values, name.name, others)


def submit_product(user_id, product_id) -> tuple[dict, bool]:
    """Suggest the user's own product for the catalog.

    Values are read from the database, never from the request. A second
    submission of the same barcode refreshes the pending one instead of
    adding another. Returns ``(submission, created)``.
    """
    product = _own_product(user_id, product_id)
    if product is None:
        raise SubmissionError("Product not found", "product_not_found", 404)
    if not product.barcode:
        raise SubmissionError("Only a product with a barcode can be suggested", "no_barcode")
    name = _primary_name(product)
    if name is None:
        raise SubmissionError("Product has no name", "invalid_product")
    if catalog_has_barcode(product.barcode):
        raise SubmissionError("This product is already in the catalog", "already_in_catalog", 409)

    submission = _pending(user_id, product.barcode)
    created = submission is None
    if created:
        submission = ProductSubmission(user_id=user_id, barcode=product.barcode, status="pending")
        db.session.add(submission)
    _fill(submission, product, name)

    try:
        db.session.commit()
    except IntegrityError:
        # A parallel request created the pending row first.
        db.session.rollback()
        submission = _pending(user_id, product.barcode)
        if submission is None:
            raise
        _fill(submission, product, name)
        db.session.commit()
        created = False

    return serialize_submission(submission), created


def latest_submission(user_id, product_id) -> dict | None:
    """The newest submission of the user's own product (or None)."""
    product = _own_product(user_id, product_id)
    if product is None:
        raise SubmissionError("Product not found", "product_not_found", 404)
    submission = (
        ProductSubmission.query
        .filter(
            ProductSubmission.user_id == user_id,
            or_(
                ProductSubmission.product_id == product.id,
                ProductSubmission.barcode == product.barcode,
            ),
        )
        .order_by(ProductSubmission.created_at.desc(), ProductSubmission.id.desc())
        .first()
    )
    return serialize_submission(submission)


# --- review (administrators only; access is checked by the caller) -------------

def _locked_pending(submission_id) -> ProductSubmission:
    submission = (
        ProductSubmission.query
        .filter_by(id=submission_id)
        .with_for_update()
        .first()
    )
    if submission is None:
        raise SubmissionError("Submission not found", "submission_not_found", 404)
    if submission.status != "pending":
        raise SubmissionError("Submission was already reviewed", "already_reviewed", 409)
    return submission


def _reviewed_values(submission, overrides: dict | None) -> dict:
    """The submission's values, or the reviewer's corrections validated like
    any product form."""
    data = {field: getattr(submission, field) for field in COPIED_FIELDS}
    data["name"] = submission.name
    if overrides:
        data.update({key: value for key, value in overrides.items() if key in data})

    try:
        name, normalized = _product_name_value(data)
        unit = (_text(data, "default_unit") or "g").lower()
        if unit not in SUPPORTED_UNITS:
            raise ProductServiceError("Unsupported default unit")
        category = (_text(data, "category") or "other").lower()
        if category not in PRODUCT_CATEGORIES:
            raise ProductServiceError("Unsupported product category")
        values = {
            "name": name,
            "normalized_name": normalized,
            "brand": _text(data, "brand", MAX_BRAND_LENGTH) or None,
            "category": category,
            "default_unit": unit,
            "grams_per_unit": _grams_per_unit(data.get("grams_per_unit", 1)),
        }
        for key in REQUIRED_NUTRIENTS:
            values[key] = _nutrition_value(data, key)
        for key in OPTIONAL_NUTRIENTS:
            values[key] = _optional_nutrition_value(data, key)
        _check_consistency(Product(**{key: values[key] for key in VALUE_FIELDS}))
    except ProductServiceError as exc:
        raise SubmissionError(str(exc), exc.code)
    return values


def _close_others(barcode, keep_id, reviewer_id, now):
    ProductSubmission.query.filter(
        ProductSubmission.barcode == barcode,
        ProductSubmission.status == "pending",
        ProductSubmission.id != keep_id,
    ).update(
        {"status": "superseded", "reviewed_by_user_id": reviewer_id, "reviewed_at": now},
        synchronize_session=False,
    )


def approve_submission(submission_id, reviewer_id, overrides: dict | None = None) -> Product:
    """Copy the submission (optionally corrected) into the shared catalog."""
    submission = _locked_pending(submission_id)
    if catalog_has_barcode(submission.barcode):
        db.session.rollback()
        raise SubmissionError("This barcode is already in the catalog", "already_in_catalog", 409)

    values = _reviewed_values(submission, overrides)
    name = values.pop("name")
    product = Product(
        owner_user_id=None,
        source="imported",
        barcode=submission.barcode,
        data_source=DATA_SOURCE,
        source_ref=submission.barcode,
        verified=False,
        **values,
    )
    now = datetime.utcnow()
    try:
        db.session.add(product)
        db.session.flush()
        db.session.add(ProductName(
            product_id=product.id,
            locale=submission.locale,
            name=name,
            normalized_name=values["normalized_name"],
        ))
        submission.status = "approved"
        submission.reviewed_by_user_id = reviewer_id
        submission.reviewed_at = now
        submission.catalog_product_id = product.id
        _close_others(submission.barcode, submission.id, reviewer_id, now)
        db.session.commit()
    except IntegrityError:
        # The catalog barcode index: someone else added it meanwhile.
        db.session.rollback()
        raise SubmissionError("This barcode is already in the catalog", "already_in_catalog", 409)
    return product


def reject_submission(submission_id, reviewer_id, reason: str | None = None) -> None:
    submission = _locked_pending(submission_id)
    reason = " ".join((reason or "").split())[:MAX_REJECT_REASON_LENGTH] or None
    submission.status = "rejected"
    submission.reject_reason = reason
    submission.reviewed_by_user_id = reviewer_id
    submission.reviewed_at = datetime.utcnow()
    db.session.commit()


# --- review queue ---------------------------------------------------------------

MAX_QUEUE_ROWS = 300


def pending_groups() -> list[dict]:
    """Pending submissions grouped by barcode. Barcodes suggested by more
    distinct people and with fewer flags come first, then the oldest."""
    rows = (
        ProductSubmission.query
        .filter_by(status="pending")
        .order_by(ProductSubmission.created_at, ProductSubmission.id)
        .limit(MAX_QUEUE_ROWS)
        .all()
    )
    groups: dict[str, list[ProductSubmission]] = {}
    for row in rows:
        groups.setdefault(row.barcode, []).append(row)

    result = [
        {
            "barcode": barcode,
            "submissions": items,
            "people": len({item.user_id for item in items}),
            "flags": sorted({flag for item in items for flag in item.flags or []}),
            "oldest": items[0].created_at,
        }
        for barcode, items in groups.items()
    ]
    result.sort(key=lambda group: (-group["people"], len(group["flags"]), group["oldest"]))
    return result


def recently_reviewed(limit=20) -> list[ProductSubmission]:
    return (
        ProductSubmission.query
        .filter(ProductSubmission.status.in_(("approved", "rejected")))
        .order_by(ProductSubmission.reviewed_at.desc(), ProductSubmission.id.desc())
        .limit(limit)
        .all()
    )
