"""Users suggest their own barcode products; the owner approves them into the catalog."""

import pytest
from werkzeug.security import generate_password_hash

from backend.app.extensions import db
from backend.app.models import Product, ProductSubmission, User
from backend.app.services.nutrition.barcode import gs1_check_digit
from backend.app.services.nutrition.submission_service import (
    SubmissionError,
    approve_submission,
    check_values,
    reject_submission,
)


def gtin(body: str) -> str:
    return body + str(gs1_check_digit(body))


GRAPES = gtin("482000012345")
OTHER = gtin("590000000001")

GOOD = {
    "kcal_per_100g": 69,
    "protein_per_100g": 0.7,
    "fat_per_100g": 0.2,
    "carbs_per_100g": 16.0,
    "fiber_per_100g": 0.9,
}


def login(client, email="test@example.com"):
    return client.post("/auth/login", data={"email": email, "password": "password123"})


def make_user(name):
    user = User(username=name, email=f"{name}@example.com", password=generate_password_hash("password123"))
    db.session.add(user)
    db.session.commit()
    return user


def create_product(client, barcode=GRAPES, name="Виноград Бедрьо", **values):
    body = {"name": name, "barcode": barcode, "locale": "uk", **GOOD, **values}
    response = client.post("/api/nutrition/products", json=body)
    assert response.status_code == 201, response.get_json()
    return response.get_json()["id"]


def submit(client, product_id):
    return client.post(f"/api/nutrition/products/{product_id}/submit")


def catalog_product(barcode):
    return Product.query.filter_by(owner_user_id=None, barcode=barcode).first()


# --- submitting ------------------------------------------------------------------


def test_submission_snapshots_the_product_from_the_database(app, client, user):
    login(client)
    product_id = create_product(client)

    response = submit(client, product_id)

    assert response.status_code == 201
    assert response.get_json()["submission"]["status"] == "pending"
    row = ProductSubmission.query.one()
    assert (row.user_id, row.product_id, row.barcode) == (user.id, product_id, GRAPES)
    assert (row.name, row.locale, row.kcal_per_100g, row.fiber_per_100g) == ("Виноград Бедрьо", "uk", 69, 0.9)
    assert row.sugar_per_100g is None
    assert row.flags == []
    # Nothing reaches the catalog before a review.
    assert catalog_product(GRAPES) is None


def test_resubmitting_refreshes_the_pending_submission(app, client, user):
    login(client)
    product_id = create_product(client)
    submit(client, product_id)
    client.patch(f"/api/nutrition/products/{product_id}", json={"kcal_per_100g": 72, "locale": "uk"})

    response = submit(client, product_id)

    assert response.status_code == 200
    assert ProductSubmission.query.count() == 1
    assert ProductSubmission.query.one().kcal_per_100g == 72


def test_someone_elses_product_cannot_be_submitted(app, client, user):
    other = make_user("other")
    login(client, other.email)
    product_id = create_product(client)
    client.post("/auth/logout")
    login(client)

    assert submit(client, product_id).status_code == 404
    assert client.get(f"/api/nutrition/products/{product_id}/submission").status_code == 404
    assert ProductSubmission.query.count() == 0


def test_product_without_barcode_cannot_be_submitted(app, client, user):
    login(client)
    product_id = create_product(client, barcode=None)

    response = submit(client, product_id)

    assert response.status_code == 400
    assert response.get_json()["code"] == "no_barcode"


def test_barcode_already_in_catalog_is_not_submitted(app, client, user):
    db.session.add(Product(source="system", barcode=GRAPES, kcal_per_100g=70, protein_per_100g=1,
                           fat_per_100g=0, carbs_per_100g=16))
    db.session.commit()
    login(client)
    product_id = create_product(client)

    response = submit(client, product_id)

    assert response.status_code == 409
    assert response.get_json()["code"] == "already_in_catalog"


def test_submissions_are_limited_per_day(app, client, user):
    login(client)
    product_id = create_product(client)

    statuses = [submit(client, product_id).status_code for _ in range(11)]

    assert statuses[0] == 201
    assert statuses[1:10] == [200] * 9
    assert statuses[10] == 429


def test_user_sees_the_status_of_their_submission(app, client, user):
    login(client)
    product_id = create_product(client)
    assert client.get(f"/api/nutrition/products/{product_id}/submission").get_json() == {"submission": None}

    submission_id = submit(client, product_id).get_json()["submission"]["id"]
    reject_submission(submission_id, reviewer_id=user.id, reason="  Фото   не   збігається ")

    status = client.get(f"/api/nutrition/products/{product_id}/submission").get_json()["submission"]
    assert status["status"] == "rejected"
    assert status["reject_reason"] == "Фото не збігається"


# --- automatic checks --------------------------------------------------------------


def values(**overrides):
    return {"fiber_per_100g": None, **GOOD, **overrides}


@pytest.mark.parametrize(
    "overrides, name, flag",
    [
        ({"kcal_per_100g": 150}, "Виноград", "energy_mismatch"),
        ({"kcal_per_100g": 289}, "Виноград", "looks_like_kj"),
        ({"protein_per_100g": 40, "fat_per_100g": 40, "carbs_per_100g": 30, "kcal_per_100g": 640},
         "Суміш", "over_100g"),
        ({"fat_per_100g": 99.9, "carbs_per_100g": 0, "protein_per_100g": 0, "fiber_per_100g": 0,
          "kcal_per_100g": 920}, "Олія", "too_dense"),
        ({}, "123456", "bad_name"),
        ({}, "ааааа", "bad_name"),
    ],
)
def test_checks_flag_suspicious_values(overrides, name, flag):
    assert flag in check_values(values(**overrides), name)


def test_plausible_product_has_no_flags():
    assert check_values(values(), "Виноград Бедрьо") == []


def test_submissions_that_disagree_are_flagged(app, client, user):
    other = make_user("other")
    login(client, other.email)
    submit(client, create_product(client, kcal_per_100g=69))
    client.post("/auth/logout")
    login(client)

    submit(client, create_product(client, kcal_per_100g=95, carbs_per_100g=22.5))

    mine = ProductSubmission.query.filter_by(user_id=user.id).one()
    assert "disagrees" in mine.flags


# --- review ------------------------------------------------------------------------------


def test_approval_adds_an_unverified_catalog_product_that_others_find(app, client, user):
    other = make_user("other")
    login(client, other.email)
    submit(client, create_product(client))
    client.post("/auth/logout")
    login(client)
    submit(client, create_product(client, kcal_per_100g=70))
    first, second = ProductSubmission.query.order_by(ProductSubmission.id).all()

    approve_submission(first.id, reviewer_id=user.id, overrides={"brand": "Бедрьо"})

    product = catalog_product(GRAPES)
    assert (product.source, product.data_source, product.source_ref) == ("imported", "community", GRAPES)
    assert product.verified is False
    assert product.owner_user_id is None
    assert product.brand == "Бедрьо"
    db.session.refresh(second)
    assert (first.status, first.catalog_product_id, second.status) == ("approved", product.id, "superseded")

    third = make_user("third")
    client.post("/auth/logout")
    login(client, third.email)
    found = client.get(f"/api/nutrition/products/barcode/{GRAPES}?locale=uk").get_json()
    assert found["status"] == "found"
    assert found["product"]["id"] == product.id
    assert found["product"]["name"] == "Виноград Бедрьо"


def test_reviewer_corrections_are_validated(app, client, user):
    login(client)
    submission_id = submit(client, create_product(client)).get_json()["submission"]["id"]

    with pytest.raises(SubmissionError):
        approve_submission(submission_id, reviewer_id=user.id, overrides={"kcal_per_100g": -5})

    assert catalog_product(GRAPES) is None
    assert db.session.get(ProductSubmission, submission_id).status == "pending"


def test_a_reviewed_submission_cannot_be_reviewed_again(app, client, user):
    login(client)
    submission_id = submit(client, create_product(client)).get_json()["submission"]["id"]
    reject_submission(submission_id, reviewer_id=user.id)

    with pytest.raises(SubmissionError) as error:
        approve_submission(submission_id, reviewer_id=user.id)

    assert error.value.code == "already_reviewed"
    assert catalog_product(GRAPES) is None

