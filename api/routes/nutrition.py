from datetime import date

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from api.responses import too_many_requests
from backend.app.services.nutrition.budget_service import week_budget
from backend.app.services.nutrition.barcode_service import (
    BarcodeLookupError,
    import_barcode_product,
    lookup_barcode,
)
from backend.app.services.nutrition.calculation_service import NutritionValidationError
from backend.app.services.nutrition.day_service import get_daily_nutrition_data, load_meal_for_display
from backend.app.services.nutrition.dish_service import (
    DishServiceError,
    create_dish,
    delete_dish,
    get_user_dish,
    list_dishes,
    log_food,
    serialize_dish,
    update_dish,
)
from backend.app.services.nutrition.meal_categories import normalize_meal_category
from backend.app.services.nutrition.item_service import add_item_service, add_items_service, delete_item_service, update_item_service
from backend.app.services.nutrition.meal_service import (
    add_meal_service,
    copy_yesterday_service,
    delete_meal_service,
    update_meal_service,
)
from backend.app.services.nutrition.product_service import (
    ProductServiceError,
    archive_user_product,
    create_user_product,
    find_own_product_by_name,
    get_favorites,
    get_product,
    get_recent,
    get_user_products,
    normalize_locale,
    search_products_page,
    set_favorite,
    update_user_product,
)
from backend.app.services.nutrition.recommendation_service import get_nutrition_recommendations
from backend.app.services.nutrition.serializers import serialize_meal
from backend.app.services.nutrition.submission_service import (
    SubmissionError,
    latest_submission,
    submit_product,
)
from backend.app.services.nutrition.stats_service import get_day_details, get_stats, get_year_heatmap
from backend.app.services.nutrition.water_service import add_water_service, get_water_data
from backend.app.services.nutrition.weight_service import (
    can_weigh_in,
    delete_user_weight,
    get_weight_data,
    update_user_weight,
)
from backend.app.utils import clock
from backend.app.utils.rate_limit import hit_limit
from backend.app.utils.validation import PROFILE_RANGES, ValidationError, clean_client_key, finite_number

nutrition_api = Blueprint("nutrition_api", __name__, url_prefix="/api/nutrition")

# One range for the profile form, the API and the weight input.
MIN_WEIGHT_KG, MAX_WEIGHT_KG, _ = PROFILE_RANGES["weight"]
MAX_WATER_LITERS_PER_ENTRY = 5.0
MAX_BULK_ITEMS = 50

# Per user and minute. A lookup may reach Open Food Facts (the app-wide
# outbound budget is enforced separately in the service).
BARCODE_LOOKUPS_PER_MINUTE = 30
BARCODE_IMPORTS_PER_MINUTE = 10
# Per user and day: every suggestion lands in the owner's weekly review.
PRODUCT_SUBMISSIONS_PER_DAY = 10


def _error(message, code, status=400):
    """JSON error with a stable ``code`` the clients can translate."""
    return jsonify({"error": message, "code": code}), status


def _day(raw, allowed=clock.can_be_logged):
    """``(date, error_response)`` for an optional YYYY-MM-DD, today when it is missing."""
    if raw in (None, ""):
        return clock.today(), None
    try:
        day = date.fromisoformat(str(raw))
    except ValueError:
        day = None
    if day is None or not allowed(day):
        return None, _error("Invalid date", "invalid_date")
    return day, None


def _product_error(exc):
    status = 409 if exc.code in ("duplicate_product", "duplicate_barcode") else 400
    return _error(str(exc), exc.code, status)


def _barcode_error(exc):
    response = _error(str(exc), exc.code, exc.status)
    if exc.status == 503:
        response[0].headers["Retry-After"] = "60"
    return response


def _int_arg(name, default):
    try:
        return int(request.args.get(name, default))
    except (TypeError, ValueError):
        return default


def _item_payload(data):
    return {
        "meal_id": data.get("meal_id"),
        "product_id": data.get("product_id"),
        "amount": data.get("amount"),
        "unit": data.get("unit"),
        "locale": data.get("locale", "en"),
    }


def _entry_update_payload(data):
    payload = {
        "locale": data.get("locale", "en"),
    }

    for key in ("meal_id", "product_id", "amount", "unit"):
        if key in data:
            payload[key] = data[key]

    return payload


@nutrition_api.get("/day")
@login_required
def api_day():
    return jsonify(get_daily_nutrition_data(
        current_user.id,
        normalize_locale(request.args.get("locale")),
    ))


@nutrition_api.get("/today")
@login_required
def api_today():
    return jsonify(get_daily_nutrition_data(
        current_user.id,
        normalize_locale(request.args.get("locale")),
    ))


@nutrition_api.get("/day/<date_string>")
@login_required
def api_day_details(date_string):
    try:
        target_date = date.fromisoformat(date_string)
    except ValueError:
        return jsonify({"error": "Invalid date"}), 400
    return jsonify(get_day_details(
        current_user.id,
        target_date,
        normalize_locale(request.args.get("locale")),
    ))


@nutrition_api.get("/recommendations")
@login_required
def api_recommendations():
    return jsonify(get_nutrition_recommendations(current_user.id))


@nutrition_api.get("/products")
@login_required
def api_products():
    locale = normalize_locale(request.args.get("locale"))
    query = request.args.get("q", "")
    category = request.args.get("category")

    try:
        limit = int(request.args.get("limit", 20))
    except (TypeError, ValueError):
        limit = 20
    try:
        offset = int(request.args.get("offset", 0))
    except (TypeError, ValueError):
        offset = 0

    products, has_more = search_products_page(
        current_user.id,
        query=query,
        locale=locale,
        limit=limit,
        category=category,
        offset=offset,
    )
    return jsonify({"products": products, "has_more": has_more})


@nutrition_api.get("/products/recent")
@login_required
def api_recent_products():
    return jsonify({
        "products": get_recent(
            current_user.id,
            normalize_locale(request.args.get("locale")),
        )
    })


@nutrition_api.get("/products/favorites")
@login_required
def api_favorite_products():
    return jsonify({
        "products": get_favorites(
            current_user.id,
            normalize_locale(request.args.get("locale")),
        )
    })


@nutrition_api.get("/products/mine")
@login_required
def api_my_products():
    return jsonify({
        "products": get_user_products(
            current_user.id,
            normalize_locale(request.args.get("locale")),
        )
    })


@nutrition_api.get("/products/barcode/<code>")
@login_required
def api_barcode_lookup(code):
    """Product for a scanned barcode: from the catalog, or a preview from
    Open Food Facts that ``POST …/import`` adds to the catalog."""
    if hit_limit("barcode_lookup", current_user.id, BARCODE_LOOKUPS_PER_MINUTE, 60):
        return too_many_requests()
    try:
        result = lookup_barcode(
            current_user.id,
            code,
            normalize_locale(request.args.get("locale")),
        )
    except BarcodeLookupError as exc:
        return _barcode_error(exc)
    return jsonify(result)


@nutrition_api.post("/products/barcode/<code>/import")
@login_required
def api_barcode_import(code):
    """Adds the scanned product to the shared catalog. Only the barcode is
    taken from the client; values come from the server's lookup."""
    if hit_limit("barcode_import", current_user.id, BARCODE_IMPORTS_PER_MINUTE, 60):
        return too_many_requests()
    data = request.get_json(silent=True) or {}
    try:
        product, created = import_barcode_product(
            current_user.id,
            code,
            normalize_locale(data.get("locale")),
        )
    except BarcodeLookupError as exc:
        return _barcode_error(exc)
    return jsonify({"product": product, "created": created}), 201 if created else 200


@nutrition_api.get("/products/<int:product_id>")
@login_required
def api_product(product_id):
    product = get_product(
        current_user.id,
        product_id,
        normalize_locale(request.args.get("locale")),
    )
    if product is None:
        return _error("Product not found", "product_not_found", 404)
    return jsonify(product)


@nutrition_api.post("/products")
@login_required
def api_create_product():
    data = request.get_json() or {}
    try:
        product = create_user_product(
            current_user.id,
            data,
            normalize_locale(data.get("locale")),
        )
    except ProductServiceError as exc:
        return _product_error(exc)
    return jsonify(product), 201


@nutrition_api.patch("/products/<int:product_id>")
@login_required
def api_update_product(product_id):
    data = request.get_json() or {}
    try:
        product = update_user_product(
            current_user.id,
            product_id,
            data,
            normalize_locale(data.get("locale")),
        )
    except ProductServiceError as exc:
        return _product_error(exc)

    if product is None:
        return _error("Product not found", "product_not_found", 404)
    return jsonify(product)


@nutrition_api.delete("/products/<int:product_id>")
@login_required
def api_delete_product(product_id):
    if not archive_user_product(current_user.id, product_id):
        return _error("User product not found", "product_not_found", 404)
    return jsonify({"status": "ok"})


@nutrition_api.post("/products/<int:product_id>/submit")
@login_required
def api_submit_product(product_id):
    """Suggest the user's own barcode product for the shared catalog. Only
    the product id is taken from the client; values come from the database."""
    if hit_limit("product_submit", current_user.id, PRODUCT_SUBMISSIONS_PER_DAY, 86400):
        return too_many_requests()
    try:
        submission, created = submit_product(current_user.id, product_id)
    except SubmissionError as exc:
        return _error(str(exc), exc.code, exc.status)
    return jsonify({"submission": submission}), 201 if created else 200


@nutrition_api.get("/products/<int:product_id>/submission")
@login_required
def api_product_submission(product_id):
    try:
        submission = latest_submission(current_user.id, product_id)
    except SubmissionError as exc:
        return _error(str(exc), exc.code, exc.status)
    return jsonify({"submission": submission})


@nutrition_api.post("/products/<int:product_id>/favorite")
@login_required
def api_favorite_product(product_id):
    data = request.get_json() or {}
    product = set_favorite(
        current_user.id,
        product_id,
        bool(data.get("favorite", True)),
        normalize_locale(data.get("locale")),
    )
    if product is None:
        return _error("Product not found", "product_not_found", 404)
    return jsonify(product)


@nutrition_api.post("/meals")
@login_required
def api_add_meal():
    data = request.get_json(silent=True) or {}
    category = (
        normalize_meal_category(data.get("category"))
        or normalize_meal_category(data.get("name"))
    )

    if category is None:
        return _error("Unknown meal category", "invalid_category")

    meal = add_meal_service(
        current_user.id,
        {
            "category": category,
            "time": data.get("time"),
            "date": data.get("date"),
        },
    )
    return jsonify(serialize_meal(meal, normalize_locale(data.get("locale")))), 201


@nutrition_api.put("/meals/<int:meal_id>")
@login_required
def api_edit_meal(meal_id):
    data = request.get_json(silent=True) or {}

    if "category" in data and normalize_meal_category(data.get("category")) is None:
        return _error("Unknown meal category", "invalid_category")

    meal = update_meal_service(
        current_user.id,
        meal_id,
        data,
    )
    if meal is None:
        return _error("Meal not found", "meal_not_found", 404)
    return jsonify(serialize_meal(meal, normalize_locale(data.get("locale")))), 200


@nutrition_api.delete("/meals/<int:meal_id>")
@login_required
def api_delete_meal(meal_id):
    if not delete_meal_service(current_user.id, meal_id):
        return _error("Meal not found", "meal_not_found", 404)
    return jsonify({"status": "ok"})


def _legacy_item_to_product(data):
    """
    Temporary compatibility path for the old manual nutrition modal.

    The current nutrition domain is Product -> Entry. Legacy clients used to
    submit a name plus nutrition values directly, so convert that payload into
    a user-owned Product first and let the normal entry service calculate the
    resulting MealItem.
    """
    name = data.get("name")
    name = name.strip() if isinstance(name, str) else ""
    if not name:
        raise NutritionValidationError("Product name is required")

    values = {
        "kcal_per_100g": data.get("calories", 0),
        "protein_per_100g": data.get("protein", 0),
        "fat_per_100g": data.get("fat", 0),
        "carbs_per_100g": data.get("carbs", 0),
    }
    # The same manual entry twice: reuse the product made the first time,
    # as long as its values match (product names are unique per user).
    existing = find_own_product_by_name(current_user.id, name)
    if existing is not None:
        sent = {key: finite_number(value or 0) for key, value in values.items()}
        if None in sent.values():
            raise NutritionValidationError("Nutrition values must be numbers")
        same = all(
            abs(float(getattr(existing, key)) - value) < 1e-6
            for key, value in sent.items()
        )
        if same:
            return existing.id
        raise ProductServiceError(
            "You already have a product with this name",
            "duplicate_product",
        )

    product = create_user_product(
        current_user.id,
        {
            "name": name,
            "locale": data.get("locale", "en"),
            "kcal_per_100g": data.get("calories", 0),
            "protein_per_100g": data.get("protein", 0),
            "fat_per_100g": data.get("fat", 0),
            "carbs_per_100g": data.get("carbs", 0),
            # Not sent = unknown, not 0 g.
            "fiber_per_100g": data.get("fiber"),
            "default_unit": "g",
            "grams_per_unit": 1,
        },
        normalize_locale(data.get("locale")),
    )

    return product["id"]


def _create_item():
    data = request.get_json() or {}

    if not data.get("meal_id"):
        return jsonify({"error": "meal_id is required"}), 400

    try:
        if not data.get("product_id"):
            data["product_id"] = _legacy_item_to_product(data)
            data["amount"] = 100
            data["unit"] = "g"

        item = add_item_service(current_user.id, _item_payload(data))
    except (NutritionValidationError, ProductServiceError) as exc:
        return _error(str(exc), "invalid_entry")

    if item is None:
        return _error("Meal not found", "meal_not_found", 404)

    return jsonify({
        "id": item.id,
        "status": "ok",
    }), 201


@nutrition_api.post("/entries")
@login_required
def api_add_entry():
    return _create_item()


@nutrition_api.post("/entries/bulk")
@login_required
def api_add_entries_bulk():
    data = request.get_json() or {}
    meal_id = data.get("meal_id")
    items = data.get("items")

    if not meal_id:
        return jsonify({"error": "meal_id is required"}), 400
    if not isinstance(items, list) or not items:
        return jsonify({"error": "items must be a non-empty list"}), 400
    if len(items) > MAX_BULK_ITEMS:
        return _error(f"At most {MAX_BULK_ITEMS} items at once", "invalid_entry")

    payload = []
    for item in items:
        if not isinstance(item, dict):
            return jsonify({"error": "Each item must be an object"}), 400
        payload.append({
            "product_id": item.get("product_id"),
            "amount": item.get("amount"),
            "unit": item.get("unit"),
            "locale": item.get("locale", data.get("locale", "en")),
        })

    try:
        created = add_items_service(current_user.id, meal_id, payload)
    except (NutritionValidationError, ProductServiceError, TypeError, ValueError) as exc:
        return _error(str(exc), "invalid_entry")

    if created is None:
        return _error("Meal not found", "meal_not_found", 404)

    return jsonify({
        "status": "ok",
        "ids": [item.id for item in created],
    }), 201


@nutrition_api.post("/items")
@login_required
def api_add_item():
    return _create_item()


def _update_item(item_id):
    data = request.get_json() or {}

    try:
        if not data.get("product_id") and "name" in data:
            data["product_id"] = _legacy_item_to_product(data)
            data["amount"] = 100
            data["unit"] = "g"

        item = update_item_service(
            current_user.id,
            item_id,
            _entry_update_payload(data),
        )
    except (NutritionValidationError, ProductServiceError) as exc:
        return _error(str(exc), "invalid_entry")

    if item is None:
        return _error("Entry not found", "entry_not_found", 404)

    return jsonify({
        "id": item.id,
        "status": "ok",
    })


@nutrition_api.patch("/entries/<int:item_id>")
@login_required
def api_update_entry(item_id):
    return _update_item(item_id)


@nutrition_api.put("/items/<int:item_id>")
@login_required
def api_edit_item(item_id):
    return _update_item(item_id)


def _delete_item(item_id):
    if not delete_item_service(current_user.id, item_id):
        return _error("Entry not found", "entry_not_found", 404)
    return jsonify({"status": "ok"})


@nutrition_api.delete("/entries/<int:item_id>")
@login_required
def api_delete_entry(item_id):
    return _delete_item(item_id)


@nutrition_api.delete("/items/<int:item_id>")
@login_required
def api_delete_item(item_id):
    return _delete_item(item_id)


@nutrition_api.get("/dishes")
@login_required
def api_dishes():
    dishes, has_more = list_dishes(
        current_user.id,
        locale=normalize_locale(request.args.get("locale")),
        query=request.args.get("q", ""),
        sort=request.args.get("sort", "recent"),
        limit=_int_arg("limit", 20),
        offset=_int_arg("offset", 0),
    )
    return jsonify({"dishes": dishes, "has_more": has_more})


@nutrition_api.post("/dishes")
@login_required
def api_create_dish():
    data = request.get_json(silent=True) or {}
    try:
        dish = create_dish(current_user.id, data, normalize_locale(data.get("locale")))
    except DishServiceError as exc:
        return _error(str(exc), exc.code, exc.status)
    return jsonify(dish), 201


@nutrition_api.get("/dishes/<int:dish_id>")
@login_required
def api_dish(dish_id):
    dish = get_user_dish(current_user.id, dish_id)
    if dish is None:
        return _error("Dish not found", "dish_not_found", 404)
    return jsonify(serialize_dish(dish, normalize_locale(request.args.get("locale"))))


@nutrition_api.patch("/dishes/<int:dish_id>")
@login_required
def api_update_dish(dish_id):
    data = request.get_json(silent=True) or {}
    try:
        dish = update_dish(
            current_user.id, dish_id, data, normalize_locale(data.get("locale"))
        )
    except DishServiceError as exc:
        return _error(str(exc), exc.code, exc.status)
    if dish is None:
        return _error("Dish not found", "dish_not_found", 404)
    return jsonify(dish)


@nutrition_api.delete("/dishes/<int:dish_id>")
@login_required
def api_delete_dish(dish_id):
    if not delete_dish(current_user.id, dish_id):
        return _error("Dish not found", "dish_not_found", 404)
    return jsonify({"status": "ok"})


@nutrition_api.post("/log")
@login_required
def api_log_food():
    """Log products or a dish into a meal in one request.

    Finds or creates the meal for (date, category), stores every entry with
    its nutrition snapshot and, with ``"return": "day"``, answers with the
    same payload as ``GET /day`` so a client needs no second request.
    """
    data = request.get_json(silent=True) or {}
    try:
        logged = log_food(current_user.id, data)
    except DishServiceError as exc:
        return _error(str(exc), exc.code, exc.status)

    locale = normalize_locale(data.get("locale"))
    payload = {
        "status": "ok",
        "meal_id": logged.meal_id,
        "ids": logged.entry_ids,
    }
    if data.get("return") == "day":
        if logged.date == clock.today():
            payload["day"] = get_daily_nutrition_data(current_user.id, locale)
        else:
            payload["day"] = get_day_details(current_user.id, logged.date, locale)
    else:
        payload["meal"] = serialize_meal(load_meal_for_display(logged.meal_id), locale)
    return jsonify(payload), 201


@nutrition_api.post("/copy-yesterday")
@login_required
def api_copy_yesterday():
    data = request.get_json(silent=True)
    try:
        client_key = clean_client_key(data.get("client_key") if isinstance(data, dict) else None)
    except ValidationError as exc:
        return _error(str(exc), "invalid_client_key")
    copied = copy_yesterday_service(current_user.id, client_key)

    if copied is None:
        return _error("No meals found yesterday", "nothing_to_copy")

    return jsonify({"status": "ok", "copied": copied})


@nutrition_api.post("/weight")
@login_required
def api_update_weight():
    data = request.get_json() or {}
    weight = finite_number(data.get("weight"))
    if weight is None:
        return _error("Invalid weight", "invalid_weight")

    if not (MIN_WEIGHT_KG <= weight <= MAX_WEIGHT_KG):
        return _error(
            f"Weight must be between {MIN_WEIGHT_KG:g} and {MAX_WEIGHT_KG:g} kg",
            "invalid_weight",
        )

    day, error = _day(data.get("date"), lambda day: can_weigh_in(current_user.id, day))
    if error:
        return error

    entry = update_user_weight(current_user, weight, day)
    return jsonify({"status": "ok", "weight": entry.weight, "date": entry.date.isoformat()})


@nutrition_api.delete("/weight/<date_string>")
@login_required
def api_delete_weight(date_string):
    try:
        day = date.fromisoformat(date_string)
    except ValueError:
        return _error("Invalid date", "invalid_date")
    if not delete_user_weight(current_user, day):
        return _error("Weighing not found", "weight_not_found", 404)
    return jsonify({"status": "ok"})


@nutrition_api.get("/weight")
@login_required
def api_get_weight():
    return jsonify(get_weight_data(current_user.id))


@nutrition_api.get("/stats")
@login_required
def api_stats():
    asked = request.args.get("days", 7)
    every_weighing = asked == "all"
    try:
        days = 365 if every_weighing else int(asked)
    except (TypeError, ValueError):
        days = 7

    days = max(1, min(days, 365))
    return jsonify(get_stats(current_user.id, days, every_weighing=every_weighing))


@nutrition_api.get("/budget")
@login_required
def api_budget():
    return jsonify(week_budget(current_user.id))


@nutrition_api.get("/heatmap")
@login_required
def api_heatmap():
    try:
        year = int(request.args.get("year", clock.today().year))
    except (TypeError, ValueError):
        year = clock.today().year
    if not 2000 <= year <= 2100:
        return _error("Year is out of range", "invalid_year")
    return jsonify(get_year_heatmap(current_user.id, year))


@nutrition_api.get("/water")
@login_required
def api_get_water():
    target, error = _day(request.args.get("date"))
    if error:
        return error
    return jsonify(get_water_data(current_user.id, target))


@nutrition_api.post("/water")
@login_required
def api_add_water():
    data = request.get_json() or {}
    amount = finite_number(data.get("amount"))
    if amount is None:
        return _error("Invalid amount", "invalid_water")

    # Negative values subtract (fixing a mistaken entry).
    if amount == 0 or abs(amount) > MAX_WATER_LITERS_PER_ENTRY:
        return _error(
            f"Amount must be between -{MAX_WATER_LITERS_PER_ENTRY:g} and {MAX_WATER_LITERS_PER_ENTRY:g} L",
            "invalid_water",
        )

    target, error = _day(data.get("date"))
    if error:
        return error

    try:
        client_key = clean_client_key(data.get("client_key"))
    except ValidationError as exc:
        return _error(str(exc), "invalid_client_key")

    add_water_service(current_user.id, amount, target, client_key)
    water_data = get_water_data(current_user.id, target)

    return jsonify({
        "status": "ok",
        "amount": water_data["amount"],
        "recommended": water_data["recommended"],
        "recommended_available": water_data["recommended_available"],
        "date": water_data["date"],
    })
