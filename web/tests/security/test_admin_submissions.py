"""Review page for suggested products: only administrators, and its actions work."""

import pytest
from flask import g
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models import Product, ProductSubmission, User
from backend.app.services.nutrition.barcode import gs1_check_digit

PASSWORD = "password123"
ADMIN_EMAIL = "boss@example.com"
GRAPES = "482000012345" + str(gs1_check_digit("482000012345"))


def _login(client, email):
    response = client.post("/auth/login", data={"email": email, "password": PASSWORD})
    g.pop("_login_user", None)
    return response


def _make_user(name, email):
    user = User(username=name, email=email, password=generate_password_hash(PASSWORD))
    db.session.add(user)
    db.session.commit()
    return user


def _submission(user, kcal=69, flags=()):
    row = ProductSubmission(
        user_id=user.id, barcode=GRAPES, name="Виноград Бедрьо", locale="uk", category="other",
        kcal_per_100g=kcal, protein_per_100g=0.7, fat_per_100g=0.2, carbs_per_100g=16,
        liquid_ml_per_100g=0, default_unit="g", grams_per_unit=1, status="pending", flags=list(flags),
    )
    db.session.add(row)
    db.session.commit()
    return row


@pytest.fixture
def admin(app):
    app.config["ADMIN_EMAILS"] = ADMIN_EMAIL
    return _make_user("boss", ADMIN_EMAIL)


@pytest.fixture
def admin_client(app, admin):
    client = app.test_client()
    _login(client, ADMIN_EMAIL)
    return client


def _post(client, path, data=None):
    g.pop("_login_user", None)
    return client.post(path, data=data or {})


def _catalog():
    return Product.query.filter_by(owner_user_id=None, barcode=GRAPES).first()


def test_anonymous_is_sent_to_sign_in(client):
    response = client.get("/admin/submissions")
    assert response.status_code == 302
    assert "/auth/login" in response.location


def test_ordinary_user_cannot_see_or_act(app, admin, user):
    row = _submission(user)
    client = app.test_client()
    _login(client, user.email)

    assert client.get("/admin/submissions").status_code == 404
    assert _post(client, f"/admin/submissions/{row.id}/approve").status_code == 404
    assert _post(client, f"/admin/submissions/{row.id}/reject").status_code == 404
    assert _catalog() is None
    assert db.session.get(ProductSubmission, row.id).status == "pending"


def test_admin_telegram_session_is_not_enough(app, admin, user):
    _submission(user)
    client = app.test_client()
    _login(client, ADMIN_EMAIL)
    with client.session_transaction() as session:
        session["tg_identity"] = 1

    assert client.get("/admin/submissions").status_code != 200


def test_admin_sees_the_queue_with_flags(admin_client, user):
    _submission(user, flags=["looks_like_kj"])

    page = admin_client.get("/admin/submissions")

    assert page.status_code == 200
    assert page.headers["Cache-Control"] == "no-store"
    html = page.get_data(as_text=True)
    assert GRAPES in html
    assert "Виноград Бедрьо" in html
    assert "кДж" in html


def test_admin_approves_with_corrections(admin_client, user):
    row = _submission(user)
    form = {"edit": "1", "name": "Виноград кишмиш", "brand": "Бедрьо", "kcal_per_100g": "70",
            "protein_per_100g": "0.7", "fat_per_100g": "0.2", "carbs_per_100g": "16",
            "fiber_per_100g": "", "sugar_per_100g": "15", "saturated_fat_per_100g": "", "salt_per_100g": ""}

    response = _post(admin_client, f"/admin/submissions/{row.id}/approve", form)

    assert response.status_code == 302
    product = _catalog()
    assert (product.kcal_per_100g, product.sugar_per_100g, product.fiber_per_100g) == (70, 15, None)
    assert product.brand == "Бедрьо"
    assert product.names[0].name == "Виноград кишмиш"
    assert db.session.get(ProductSubmission, row.id).status == "approved"


def test_admin_rejects_with_reason(admin_client, user):
    row = _submission(user)

    _post(admin_client, f"/admin/submissions/{row.id}/reject", {"reason": "Не той продукт"})

    row = db.session.get(ProductSubmission, row.id)
    assert (row.status, row.reject_reason) == ("rejected", "Не той продукт")
    assert _catalog() is None


def test_invalid_correction_is_reported_not_saved(admin_client, user):
    row = _submission(user)

    response = _post(admin_client, f"/admin/submissions/{row.id}/approve",
                     {"edit": "1", "name": "Виноград", "kcal_per_100g": "abc"})
    page = admin_client.get(response.location)

    assert "Не схвалено" in page.get_data(as_text=True)
    assert _catalog() is None
    assert db.session.get(ProductSubmission, row.id).status == "pending"
