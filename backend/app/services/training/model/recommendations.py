from typing import Dict, Optional, Sequence

from .payload import recommendation_payload
from .service import TrainingModelService


def build_recommendations(user, sessions: Optional[Sequence] = None, target_day=None) -> Dict:
    """Training recommendations of the model as the API serves them.

    ``sessions`` may be passed to analyse a given set of sessions; otherwise
    the model loads the user's recent history itself (batched, no N+1).
    """
    return recommendation_payload(TrainingModelService.analyse_user(user, target_day, sessions))
