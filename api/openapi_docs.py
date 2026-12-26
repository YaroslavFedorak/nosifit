"""What the OpenAPI description cannot read from the routes themselves.

api/openapi.py takes paths, methods and parameters from the URL map and the
views. This module adds who may call each operation and, for the operations
described so far, the request and response bodies. Every response schema
here is checked against real responses in web/tests/unit/test_openapi.py;
operations not listed in OPERATIONS are published with an undescribed body.

Schemas list as ``required`` only the fields every response carries.
"""

STR = {"type": "string"}
INT = {"type": "integer"}
NUM = {"type": "number"}
BOOL = {"type": "boolean"}
DATE = {"type": "string", "format": "date"}
ANY_OBJECT = {"type": "object"}


def nullable(schema):
    return {**schema, "type": [schema["type"], "null"]}


def arr(items):
    return {"type": "array", "items": items}


def obj(required=(), **properties):
    schema = {"type": "object", "properties": properties}
    if required:
        schema["required"] = sorted(required)
    return schema


def ref(name):
    return {"$ref": f"#/components/schemas/{name}"}


# --- Who may call what ----------------------------------------------------------------

# By blueprint (legacy name); OPERATIONS may override per endpoint.
AUTH_BY_BLUEPRINT = {
    "telegram_api": "bot",
    "i18n": "public",
}
DEFAULT_AUTH = "session"

TAGS = {
    "dashboard_api": "dashboard",
    "training_dashboard_api": "dashboard",
    "equipment_api": "equipment",
    "i18n": "translations",
    "injury_api": "injuries",
    "nutrition_api": "nutrition",
    "onboarding_api": "onboarding",
    "recovery": "recovery",
    "telegram_api": "telegram",
    "mobile_auth_api": "mobile",
    "training_api": "training",
    "sports_api": "sports",
    "steps_api": "steps",
    "reminders_api": "reminders",
    "consent_api": "consent",
}


# --- Shared schemas ---------------------------------------------------------------------

STATUS = obj(["status"], status=STR)

SCHEMAS = {
    "Error": obj(
        ["code", "message", "error"],
        code={"type": "string", "pattern": "^[a-z][a-z0-9_]*$", "description": "Stable, machine-readable."},
        message={"type": "string", "description": "Human-readable; never internals."},
        error={"description": "Kept for older clients: a code or a message, as each endpoint returned before."},
        details={"type": "object", "description": "Extra data, where an endpoint has some."},
    ),
    "Status": STATUS,
    "MobileUser": obj(["id", "name", "email"], id=INT, name=STR, email=STR),
    "MealItem": obj(
        ["id", "name", "calories", "protein", "fat", "carbs"],
        id=INT,
        name=STR,
        product_id=nullable(INT),
        dish_id=nullable(INT),
        dish_name=nullable(STR),
        amount=nullable(NUM),
        unit=nullable(STR),
        weight=nullable(NUM),
        liquid_ml=nullable(NUM),
        calories=NUM,
        protein=NUM,
        fat=NUM,
        carbs=NUM,
        fiber=nullable(NUM),
        sugar=nullable(NUM),
        salt=nullable(NUM),
        saturated_fat=nullable(NUM),
    ),
    "Meal": obj(
        ["id", "name", "category", "date", "time", "items", "total_calories", "total_protein", "total_fat",
         "total_carbs", "fiber_complete", "sugar_complete"],
        id=INT,
        name=STR,
        category={"type": "string", "enum": ["breakfast", "lunch", "dinner", "snack"]},
        date=DATE,
        time=nullable(STR),
        items=arr(ref("MealItem")),
        total_calories=NUM,
        total_protein=NUM,
        total_fat=NUM,
        total_carbs=NUM,
        total_fiber=nullable(NUM),
        total_sugar=nullable(NUM),
        fiber_complete=BOOL,
        sugar_complete=BOOL,
    ),
    "NutritionDay": obj(
        ["kcal", "kcal_goal", "meals", "goals", "macros_ratio"],
        kcal=NUM,
        kcal_goal=NUM,
        # null when there is no calorie target (goals_available is false).
        kcal_percent=nullable(NUM),
        kcal_balance=nullable(NUM),
        kcal_remaining=nullable(NUM),
        goals_available=BOOL,
        water=NUM,
        # null when the goal cannot be calculated (no usable weight).
        water_goal=nullable(NUM),
        water_percent=nullable(NUM),
        quality=ANY_OBJECT,
        carb=NUM,
        fat=NUM,
        fiber=nullable(NUM),
        current_weight=nullable(NUM),
        balance_status={
            "type": "string",
            "enum": ["unavailable", "no_data", "under", "normal", "over"],
        },
        goals=obj(
            ["calories", "protein", "fat", "carbs", "available"],
            calories=NUM, protein=NUM, fat=NUM, carbs=NUM, fiber=NUM, available=BOOL, source=STR,
        ),
        macros_ratio=obj(["protein", "fat", "carbs"], protein=NUM, fat=NUM, carbs=NUM),
        meals=arr(ref("Meal")),
    ),
    "Water": obj(
        ["amount", "recommended"],
        amount=NUM,
        # Litres of fluid (drinks) for the day; null when no goal can be calculated.
        recommended=nullable(NUM),
        recommended_available=BOOL,
        date=DATE,
        kind=STR,
        status=STR,
    ),
    "WeekBudget": obj(
        ["available", "big_days"],
        available=BOOL,
        big_days=arr(INT),
        **{"from": DATE},
        to=DATE,
        total=INT,
        # Logged days only; "left" counts earlier days without entries as their plan.
        eaten=INT,
        left=INT,
        unknown_days=INT,
        today=obj(["date", "plan", "target", "eaten"], date=DATE, plan=INT, target=INT, eaten=nullable(INT)),
        days=arr(obj(["date", "plan", "eaten"], date=DATE, plan=INT, eaten=nullable(INT))),
    ),
    "Reminder": obj(["enabled", "time", "days"], enabled=BOOL, time=STR, days=arr(INT)),
    "Reminders": obj(
        ["telegram", "weigh_in", "evening", "weekly"],
        # Whether the bot can reach the person: Telegram connected and not logged out of the bot.
        telegram=BOOL,
        weigh_in=ref("Reminder"),
        evening=ref("Reminder"),
        weekly=ref("Reminder"),
    ),
    "StepsDay": obj(["date", "steps"], date=DATE, steps=nullable(INT)),
    "StepsRange": obj(
        ["from", "to", "goal", "days", "total", "average", "days_logged", "days_at_goal", "best"],
        **{"from": DATE},
        to=DATE,
        goal=nullable(INT),
        # Only the days with a record.
        days=arr(obj(["date", "steps"], date=DATE, steps=INT)),
        total=INT,
        average=nullable(INT),
        days_logged=INT,
        days_at_goal=INT,
        best={"type": ["object", "null"], "properties": {"date": DATE, "steps": INT}},
    ),
    "SportActivity": obj(
        ["id", "sport", "date", "duration_min", "distance_km", "note"],
        id=INT,
        sport=STR,
        date=DATE,
        duration_min=INT,
        distance_km=nullable(NUM),
        note=nullable(STR),
    ),
    "SportActivities": obj(
        ["sport", "has_distance", "items", "weeks"],
        sport=STR,
        has_distance=BOOL,
        items=arr(ref("SportActivity")),
        # Oldest week first; distance is null for sports without one.
        weeks=arr(obj(["start", "sessions", "minutes", "distance_km"], start=DATE, sessions=INT, minutes=INT,
                      distance_km=nullable(NUM))),
    ),
    "Weight": obj(
        ["weight"],
        weight=nullable(NUM),
        bmi=nullable(NUM),
        # WHO adult class; null (not classified) under 18 or without an age.
        bmi_category=nullable(STR),
        bmi_classified=BOOL,
        date=DATE,
        status=STR,
    ),
    "Product": obj(
        ["id", "name", "category", "kcal_per_100g", "protein_per_100g", "fat_per_100g", "carbs_per_100g",
         "is_favorite", "is_own"],
        id=INT,
        name=STR,
        brand=nullable(STR),
        barcode=nullable(STR),
        category=STR,
        kcal_per_100g=NUM,
        protein_per_100g=NUM,
        fat_per_100g=NUM,
        carbs_per_100g=NUM,
        fiber_per_100g=nullable(NUM),
        sugar_per_100g=nullable(NUM),
        default_unit=STR,
        grams_per_unit=nullable(NUM),
        is_favorite=BOOL,
        is_own=BOOL,
        verified=BOOL,
        source=STR,
    ),
    "ProductList": obj(["products", "has_more"], products=arr(ref("Product")), has_more=BOOL),
    "ProductSubmission": obj(
        ["submission"],
        submission=nullable(obj(
            ["id", "status", "barcode", "created_at"],
            id=INT,
            status=STR,
            barcode=STR,
            created_at=STR,
            reviewed_at=nullable(STR),
            reject_reason=nullable(STR),
        )),
    ),
    "DashboardDay": obj(
        ["date", "daily_score", "training", "nutrition", "recovery"],
        date=DATE,
        daily_score=NUM,
        training=obj(
            ["score", "completed", "duration", "exercise_count"],
            score=nullable(NUM),
            completed=BOOL,
            duration=INT,
            exercise_count=INT,
        ),
        nutrition=obj(["score", "calories", "protein", "water"], score=nullable(NUM), calories=NUM, protein=NUM, water=NUM),
        recovery=obj(
            ["score", "sleep_hours", "habits_completed", "habits_total"],
            score=nullable(NUM),
            sleep_hours=NUM,
            habits_completed=INT,
            habits_total=INT,
        ),
    ),
    "TrainingPlan": obj(
        ["id", "user_id", "name", "is_active", "days"],
        id=INT,
        user_id=INT,
        name=STR,
        is_active=BOOL,
        days=ANY_OBJECT,
        created_at=nullable(STR),
        updated_at=nullable(STR),
    ),
    "Injury": obj(["id", "name"], id=INT, name=STR, description=nullable(STR)),
    "TrainingSetup": obj(
        ["equipment", "injuries", "options"],
        equipment=arr(STR),
        injuries=arr(STR),
        options=obj(["equipment", "injuries"], equipment=arr(STR), injuries=arr(STR)),
    ),
    "RecoveryHabit": obj(
        ["id", "slug", "name", "points", "premium_only"],
        id=INT,
        slug=STR,
        name=STR,
        description=nullable(STR),
        category=nullable(STR),
        points=INT,
        icon=nullable(STR),
        recommended_when={"type": ["array", "null"]},
        premium_only=BOOL,
    ),
}

TELEGRAM_USER_ID = {"type": "integer", "minimum": 1, "description": "Telegram's numeric user id."}

# --- Operations ---------------------------------------------------------------------------
#
# Keyed by endpoint (the unversioned registration). Fields:
#   summary, auth ("session" | "bot" | "public"), request (schema),
#   status (success code, default 200), response (schema), errors (extra
#   codes), required_query (query parameters the operation cannot do without).

OPERATIONS = {
    # Translations
    "i18n.get_translation": {
        "summary": "Translations of one namespace; keys missing in the locale fall back to Ukrainian.",
        "response": {"type": "object", "description": "Nested object of translated strings."},
    },
    # Injuries
    "injury_api.list_injuries": {
        "summary": "The injury catalog.",
        "auth": "public",
        "response": arr(ref("Injury")),
    },
    "injury_api.set_user_injuries": {
        "summary": "Replace the user's injuries.",
        "request": obj(["injuries"], injuries=arr(INT)),
        "response": ref("Status"),
        "errors": [400],
    },
    # Equipment
    "equipment_api.get_equipment": {
        "summary": "Equipment the user has.",
        "response": arr(ANY_OBJECT),
    },
    # Dashboard
    "dashboard_api.today": {"summary": "Today's scores for training, nutrition and recovery.", "response": ref("DashboardDay")},
    "dashboard_api.heatmap": {
        "summary": "The last 365 days that have any data, with a 0-6 level each.",
        "response": obj(
            ["days", "start_date", "end_date"],
            days=arr({"allOf": [ref("DashboardDay"), obj(["level"], level=INT)]}),
            start_date=DATE,
            end_date=DATE,
        ),
    },
    # Nutrition
    "nutrition_api.api_day": {"summary": "Today's meals, totals and goals.", "response": ref("NutritionDay")},
    "nutrition_api.api_today": {"summary": "Same as /nutrition/day.", "response": ref("NutritionDay")},
    "nutrition_api.api_add_meal": {
        "summary": "Create a meal.",
        "request": obj(
            [],
            category={"type": "string", "description": "breakfast, lunch, dinner or snack (aliases accepted)"},
            name=STR,
            date=DATE,
            time=STR,
        ),
        "status": 201,
        "response": ref("Meal"),
        "errors": [400],
    },
    "nutrition_api.api_edit_meal": {
        "summary": "Change a meal's category.",
        "request": obj(["category"], category=STR),
        "response": ref("Meal"),
        "errors": [400, 404],
    },
    "nutrition_api.api_delete_meal": {"summary": "Delete a meal and its entries.", "response": ref("Status"), "errors": [404]},
    "nutrition_api.api_add_item": {
        "summary": "Add an entry to a meal (a catalog product or free-form values).",
        "request": obj(
            ["meal_id"],
            meal_id=INT,
            product_id=INT,
            name=STR,
            amount=NUM,
            unit=STR,
            calories=NUM,
            protein=NUM,
            fat=NUM,
            carbs=NUM,
        ),
        "status": 201,
        "response": obj(["id", "status"], id=INT, status=STR),
        "errors": [400, 404],
    },
    "nutrition_api.api_get_water": {
        "summary": "Fluid intake and goal for a day (today, or ?date=YYYY-MM-DD).",
        "response": ref("Water"),
        "errors": [400],
    },
    "nutrition_api.api_add_water": {
        "summary": "Add water (liters) to today or, with date, to a past day. "
                   "client_key (8 to 64 letters, digits, - or _) names the save: sent again under it, it is not stored twice.",
        "request": obj(["amount"], amount=NUM, date=DATE, client_key=STR),
        "response": ref("Water"),
        "errors": [400],
    },
    "nutrition_api.api_get_weight": {"summary": "Latest body weight and BMI.", "response": ref("Weight")},
    "nutrition_api.api_budget": {
        "summary": "This week's calories as one budget: each day's share, what was eaten and today's share.",
        "response": ref("WeekBudget"),
    },
    "reminders_api.get_reminders": {
        "summary": "The Telegram reminders and whether the bot can reach the person.",
        "response": ref("Reminders"),
    },
    "reminders_api.save_reminder": {
        "summary": "Turn a reminder (weigh_in, evening, weekly) on or off: local time HH:MM, weekdays 0 = Monday; weekly keeps Monday 09:00.",
        "request": obj(["enabled", "time", "days"], enabled=BOOL, time=STR, days=arr(INT), locale=STR),
        "response": ref("Reminder"),
        "errors": [400],
    },
    "steps_api.get_steps": {
        "summary": "Daily steps between from and to (default: the last seven days), with totals and the goal.",
        "response": ref("StepsRange"),
        "errors": [400],
    },
    "steps_api.set_steps": {
        "summary": "Set one day's steps; 0 clears the day.",
        "request": obj(["steps"], steps=INT),
        "response": ref("StepsDay"),
        "errors": [400],
    },
    "sports_api.list_activities": {
        "summary": "The latest sessions of one sport and its totals for the last eight weeks.",
        "response": ref("SportActivities"),
        "errors": [400],
    },
    "sports_api.add_activity": {
        "summary": "Log a session of a sport: date (default today), minutes, and distance for distance sports. "
                   "client_key (8 to 64 letters, digits, - or _) names the save: sent again under it, it is not stored twice.",
        "request": obj(["sport", "duration_min"], sport=STR, date=DATE, duration_min=INT, distance_km=NUM, note=STR, client_key=STR),
        "status": 201,
        "response": ref("SportActivity"),
        "errors": [400],
    },
    "sports_api.delete_activity": {
        "summary": "Delete one of the user's sport sessions.",
        "response": ref("Status"),
        "errors": [404],
    },
    "nutrition_api.api_update_weight": {
        "summary": "Record body weight (kg) for today or, with date, for a past day; replaces that day's weighing. "
                   "The newest weighing is the current weight.",
        "request": obj(["weight"], weight=NUM, date=DATE),
        "response": ref("Weight"),
        "errors": [400],
    },
    "nutrition_api.api_delete_weight": {
        "summary": "Delete the weighing of a day (YYYY-MM-DD). The current weight goes back to the one before.",
        "response": ref("Status"),
        "errors": [400, 404],
    },
    "nutrition_api.api_products": {"summary": "Search the product catalog.", "response": ref("ProductList")},
    "nutrition_api.api_submit_product": {
        "summary": "Suggest an own barcode product for the shared catalog (reviewed by hand; 10 a day). "
                   "201 for a new suggestion, 200 when it refreshes the pending one.",
        "status": 201,
        "response": ref("ProductSubmission"),
        "errors": [400, 404, 409, 429],
    },
    "nutrition_api.api_product_submission": {
        "summary": "Status of the newest suggestion of an own product.",
        "response": ref("ProductSubmission"),
        "errors": [404],
    },
    # Training
    "training_api.plans": {"summary": "The user's training plans.", "response": arr(ref("TrainingPlan"))},
    "training_api.create_plan": {
        "summary": "Create a plan; an active plan deactivates the others. "
                   "client_key (8 to 64 letters, digits, - or _) names the save: sent again under it, it is not stored twice.",
        "request": obj([], name=STR, is_active=BOOL, days=ANY_OBJECT, client_key=STR),
        "response": ref("TrainingPlan"),
        "errors": [400],
    },
    "training_api.update_plan": {
        "summary": "Rename, re-plan or (de)activate a plan.",
        "request": obj([], name=STR, is_active=BOOL, days=ANY_OBJECT),
        "response": ref("TrainingPlan"),
        "errors": [400, 404],
    },
    "training_api.delete_plan": {"summary": "Delete a plan.", "response": ref("Status"), "errors": [404]},
    "training_api.generate_plan": {
        "summary": "An unsaved recommended weekly plan built by the fixed rules of the training model.",
        "request": obj([], training_days=arr(STR), days=ANY_OBJECT),
        "response": ANY_OBJECT,
        "errors": [400],
    },
    "training_api.training_setup": {
        "summary": "The equipment the user owns, the body areas to spare, and the options for both.",
        "response": ref("TrainingSetup"),
    },
    "training_api.save_training_setup": {
        "summary": "Replace the owned equipment and the body areas a generated plan spares.",
        "request": obj([], equipment=arr(STR), injuries=arr(STR)),
        "response": ref("TrainingSetup"),
        "errors": [400],
    },
    "training_api.plan_week": {
        "summary": "The seven days of a plan for the current week, with location, equipment and completion.",
        "response": ANY_OBJECT,
        "errors": [404],
    },
    "training_api.complete_plan_day": {
        "summary": "Mark a weekday's planned workout of the current week as done; repeating it is safe.",
        "response": obj(
            ["status", "completed", "already_completed", "session_id", "date"],
            status=STR,
            completed=BOOL,
            already_completed=BOOL,
            session_id=INT,
            date=DATE,
        ),
        "errors": [404, 409],
    },
    "training_api.start_session": {
        "summary": "Start a live session, or return the one in progress.",
        "request": obj([], fatigue_before=INT),
        "response": obj(["id"], id=INT),
        "errors": [400],
    },
    "training_api.complete_session": {
        "summary": "Save a whole workout: over the session session_id names, or as a new one. An empty list deletes it. "
                   "With date it is the workout of a past day (a new one up to a year back), and an unknown session_id is a 404. "
                   "client_key (8 to 64 letters, digits, - or _) names a new workout: sent again under it, the workout is updated, not added twice.",
        "request": obj(
            ["exercises"],
            exercises=arr(ANY_OBJECT),
            session_id=nullable(INT),
            client_key=STR,
            date=DATE,
            strict=BOOL,
            fatigue_before=INT,
            fatigue_after=INT,
        ),
        "response": obj(["id", "hard_sets"], id=nullable(INT), date=DATE, is_today=BOOL, deleted=BOOL, hard_sets=NUM),
        "errors": [400, 404],
    },
    "training_api.day_details": {
        "summary": "The workouts of a day (YYYY-MM-DD) with every logged set.",
        "response": obj(["sessions"], sessions=arr(ANY_OBJECT)),
        "errors": [400],
    },
    "training_api.today_logged_session": {
        "summary": "The latest session started today, if any.",
        "response": obj(["session"], session=nullable(ANY_OBJECT)),
    },
    "training_api.exercises": {
        "summary": "The exercise catalog, one page at a time.",
        "response": obj(["items", "page", "per_page", "total"], items=arr(ANY_OBJECT), page=INT, per_page=INT, total=INT),
    },
    "training_api.search_exercise_catalog": {
        "summary": "Exercises matching a name or slug, done-before first.",
        "response": obj(["items", "query", "has_more"], items=arr(ANY_OBJECT), query=STR, has_more=BOOL),
    },
    "training_api.exercise_history": {
        "summary": "The days one exercise was done, newest first, with the best set overall and before today.",
        "response": obj(
            ["exercise", "days", "best", "previous_best"],
            exercise=ANY_OBJECT,
            days=arr(obj(["date", "is_today", "set_entries", "best"], date=DATE, is_today=BOOL, set_entries=arr(ANY_OBJECT), best=nullable(ANY_OBJECT))),
            best=nullable(ANY_OBJECT),
            previous_best=nullable(ANY_OBJECT),
        ),
        "errors": [400],
    },
    "training_api.heatmap": {
        "summary": "Logged sets and training stress per day of a year.",
        "response": obj(
            ["days"],
            days=arr(
                obj(
                    ["date", "sets", "hard_sets", "session_training_stress_proxy", "intensity_percent", "is_today"],
                    date=DATE,
                    sets=INT,
                    hard_sets=NUM,
                    session_training_stress_proxy=NUM,
                    intensity_percent=NUM,
                    is_today=BOOL,
                )
            ),
        ),
        "errors": [400],
    },
    # Recovery
    "recovery.get_habits_list": {"summary": "The habit catalog.", "response": arr(ref("RecoveryHabit"))},
    "recovery.get_day_details": {
        "summary": "Sleep, habits and training of one day (the URL id must be the signed-in user).",
        "required_query": ["date"],
        "errors": [400],
    },
    "recovery.get_snapshot": {
        "summary": "The user's recovery snapshot of a day (the URL id must be the signed-in user).",
        "response": obj(["snapshot"], snapshot=nullable(ANY_OBJECT)),
        "errors": [400, 404],
    },
    # Mobile apps
    "mobile_auth_api.login": {
        "summary": "Sign the Android or iOS app in with email and password; answers with a bearer token.",
        "auth": "public",
        "request": obj(
            ["email", "password", "platform"],
            email=STR,
            password=STR,
            platform={"type": "string", "enum": ["android", "ios"]},
            device_name=STR,
        ),
        "response": obj(
            ["token", "token_type", "expires_at", "user", "consent_required", "features"],
            token=STR,
            token_type={"type": "string", "enum": ["Bearer"]},
            expires_at=STR,
            user=ref("MobileUser"),
            consent_required=BOOL,
            features=obj(["plan_generation"], plan_generation=BOOL),
        ),
        "errors": [400, 401, 429],
    },
    "mobile_auth_api.session_info": {
        "summary": "The account the token (or session) belongs to, and whether consent is still needed.",
        "response": obj(
            ["user", "consent_required", "features"],
            user=ref("MobileUser"),
            consent_required=BOOL,
            features=obj(["plan_generation"], plan_generation=BOOL),
        ),
    },
    "mobile_auth_api.logout": {
        "summary": "Revoke the bearer token this request was made with.",
        "response": ref("Status"),
    },
    # Telegram bot
    "telegram_api.telegram_login": {
        "summary": "Sign a linked Telegram user in; the answer sets the session cookie.",
        "request": obj(
            ["telegram_user_id"], telegram_user_id=TELEGRAM_USER_ID, username=STR, restore=BOOL, language=STR
        ),
        "response": obj(["status", "username"], status=STR, username=STR),
        "errors": [404, 429],
    },
    "telegram_api.telegram_logout": {
        "summary": "Stop restoring the bot session until the next explicit login.",
        "request": obj(["telegram_user_id"], telegram_user_id=TELEGRAM_USER_ID),
        "response": ref("Status"),
    },
    "telegram_api.reminder_off": {
        "summary": "Turn off one of the bot's scheduled messages (\"stop sending these\"); needs no bot session.",
        "request": obj(
            ["telegram_user_id", "kind"],
            telegram_user_id=TELEGRAM_USER_ID,
            kind={"type": "string", "enum": ["weigh_in", "evening", "weekly"]},
            language=STR,
        ),
        "response": ref("Status"),
        "errors": [400, 404],
    },
    "telegram_api.register_start": {
        "summary": "Email a registration code (or, for a registered address, a notice). Same answer either way.",
        "request": obj(["telegram_user_id", "email"], telegram_user_id=TELEGRAM_USER_ID, email=STR),
        "response": obj(["status"], status={"type": "string", "enum": ["code_sent"]}),
        "errors": [409, 429, 503],
    },
    "telegram_api.register_verify": {
        "summary": "Create the account with the emailed code and sign in.",
        "request": obj(
            ["telegram_user_id", "email", "code"],
            telegram_user_id=TELEGRAM_USER_ID,
            email=STR,
            code={"type": "string", "pattern": "^[0-9]{6}$"},
            name=STR,
            username=STR,
        ),
        "status": 201,
        "response": obj(["status", "username"], status=STR, username=STR),
        "errors": [409, 429],
    },
    "telegram_api.link_token": {
        "summary": "A one-time link that connects this Telegram account to a signed-in website account.",
        "request": obj(
            ["telegram_user_id"],
            telegram_user_id=TELEGRAM_USER_ID,
            username=STR,
            name=STR,
            via={"type": "string", "enum": ["google", "github", "password"]},
        ),
        "response": obj(["url", "expires_in"], url=STR, expires_in=INT),
        "errors": [409, 429, 503],
    },
}
