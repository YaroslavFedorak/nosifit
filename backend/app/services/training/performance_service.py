"""The user's stored training preferences."""

from backend.app.training.models.user_pref import UserPreference


def training_preferences(user_id) -> dict:
    """key -> value of the user's stored preferences (injuries, equipment)."""
    return {p.key: p.value for p in UserPreference.query.filter_by(user_id=user_id)}
