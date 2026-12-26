from backend.app.models.user import User
from backend.app.models.user_equipment import UserEquipment
from backend.app.models.oauth_account import OAuthAccount
from backend.app.models.telegram import TelegramIdentity, TelegramLinkToken
from backend.app.models.mobile_token import MobileToken
from backend.app.models.email_outbox import EmailOutbox
from backend.app.models.activity_event import ActivityEvent
from backend.app.models.saved_request import SavedRequest

# Nutrition subsystem
from backend.app.models.nutrition.plan import NutritionPlan
from backend.app.models.nutrition.meal import Meal
from backend.app.models.nutrition.meal_item import MealItem
from backend.app.models.nutrition.category import Category
from backend.app.models.nutrition.user_goals import UserGoals
from backend.app.models.nutrition.goal_history import NutritionGoalHistory
from backend.app.models.nutrition.user_weight import UserWeight
from backend.app.models.nutrition.saved_meal import SavedMeal
from backend.app.models.nutrition.user_water import UserWater
from backend.app.models.nutrition.product import Product
from backend.app.models.nutrition.product_name import ProductName
from backend.app.models.nutrition.product_favorite import ProductFavorite
from backend.app.models.nutrition.dish import Dish, DishItem
from backend.app.models.nutrition.barcode_lookup import BarcodeLookup
from backend.app.models.nutrition.product_submission import ProductSubmission

# Training Session Engine
from backend.app.models.training_session import TrainingSession, SessionExercise
from backend.app.training.models.user_pref import UserPreference
from backend.app.models.sport_activity import SportActivity
from backend.app.models.daily_steps import DailySteps
from backend.app.models.reminder import Reminder
from backend.app.models.ops import BackupRun, FunnelCount

# Onboarding subsystem
from backend.app.models.user_profile import UserProfile
from backend.app.models.user_goals import UserTrainingGoals
from backend.app.models.injury import Injury
from backend.app.models.user_injury import UserInjury

# Recovery subsystem
from backend.app.models.recovery.sleep_entry import SleepEntry
from backend.app.models.recovery.habit import RecoveryHabit
from backend.app.models.recovery.user_habit import UserRecoveryHabit
from backend.app.models.recovery.habit_log import RecoveryHabitLog
from backend.app.models.recovery.daily_recovery_snapshot import DailyRecoverySnapshot
