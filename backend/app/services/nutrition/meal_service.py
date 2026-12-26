from datetime import date, datetime, time, timedelta

from sqlalchemy.orm import selectinload

from backend.app.extensions import db
from backend.app.utils import clock
from backend.app.models import Meal, MealItem
from backend.app.services import saved_requests
from backend.app.services.nutrition.calculation_service import sum_known
from backend.app.services.nutrition.meal_categories import normalize_meal_category


def _parse_time(value):
    if value in (None, ""):
        return None

    if isinstance(value, time):
        return value

    try:
        return datetime.strptime(value, "%H:%M").time()
    except (TypeError, ValueError):
        return None


def _parse_date(value):
    if value in (None, ""):
        return None

    if isinstance(value, date):
        return value

    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def recalc_meal_totals(meal):
    meal.total_calories = sum(item.calories or 0 for item in meal.items)
    meal.total_protein = sum(item.protein or 0 for item in meal.items)
    meal.total_fat = sum(item.fat or 0 for item in meal.items)
    meal.total_carbs = sum(item.carbs or 0 for item in meal.items)
    # Fiber and sugar may be unknown for some products: sum what is known,
    # NULL when nothing is.
    meal.total_fiber = sum_known(item.fiber for item in meal.items)
    meal.total_sugar = sum_known(item.sugar for item in meal.items)


def add_meal_service(user_id, data):
    category = normalize_meal_category(data.get("category")) or normalize_meal_category(data.get("name"))

    if category is None:
        raise ValueError("Unknown meal category")

    meal = Meal(
        user_id=user_id,
        date=_parse_date(data.get("date")) or clock.today(),
        time=_parse_time(data.get("time")),
        name=category,
        category=category,
    )

    db.session.add(meal)
    db.session.commit()

    return meal


def update_meal_service(user_id, meal_id, data):
    meal = Meal.query.filter_by(id=meal_id, user_id=user_id).first()

    if meal is None:
        return None

    category = None

    if "category" in data:
        category = normalize_meal_category(data["category"])
    elif "name" in data:
        category = normalize_meal_category(data["name"])

    if category is not None:
        meal.category = category
        meal.name = category

    if "date" in data and data["date"]:
        try:
            meal.date = datetime.strptime(
                data["date"],
                "%Y-%m-%d",
            ).date()
        except (TypeError, ValueError):
            pass

    if "time" in data:
        meal.time = _parse_time(data["time"])

    db.session.commit()

    return meal


def delete_meal_service(user_id, meal_id):
    meal = Meal.query.filter_by(id=meal_id, user_id=user_id).first()

    if meal is None:
        return False

    db.session.delete(meal)
    db.session.commit()

    return True


def _copy_meal(source_meal):
    """Today's copy of a meal, with the entries' snapshots as logged; no commit."""
    new_meal = Meal(
        user_id=source_meal.user_id,
        date=clock.today(),
        time=source_meal.time,
        name=source_meal.name,
        category=source_meal.category,
    )

    db.session.add(new_meal)
    db.session.flush()

    for source_item in source_meal.items:
        new_item = MealItem(
            meal_id=new_meal.id,
            product_id=source_item.product_id,
            name=source_item.name,
            amount=source_item.amount,
            unit=source_item.unit,
            weight=source_item.weight,
            calories=source_item.calories,
            protein=source_item.protein,
            fat=source_item.fat,
            carbs=source_item.carbs,
            fiber=source_item.fiber,
            sugar=source_item.sugar,
            saturated_fat=source_item.saturated_fat,
            salt=source_item.salt,
            basis=source_item.basis,
            dish_id=source_item.dish_id,
            dish_name=source_item.dish_name,
            liquid_ml=source_item.liquid_ml,
            category_id=source_item.category_id,
        )
        db.session.add(new_item)

    db.session.flush()
    recalc_meal_totals(new_meal)
    return new_meal


def copy_meal_service(user_id, meal_id):
    source_meal = Meal.query.filter_by(
        id=meal_id,
        user_id=user_id,
    ).first()

    if source_meal is None:
        return None

    new_meal = _copy_meal(source_meal)
    db.session.commit()

    return new_meal


def copy_yesterday_service(user_id, client_key=None):
    """Copy every meal from yesterday to today, all of them or none.

    Returns None when yesterday had no meals, otherwise how many meals were
    copied.
    """
    yesterday = clock.today() - timedelta(days=1)
    meals = (
        Meal.query
        .options(selectinload(Meal.items))
        .filter_by(user_id=user_id, date=yesterday)
        .all()
    )

    if not meals:
        return None

    if saved_requests.claim(user_id, "copy_day", client_key) is not None:
        return len(meals)

    for meal in meals:
        _copy_meal(meal)
    db.session.commit()

    return len(meals)
