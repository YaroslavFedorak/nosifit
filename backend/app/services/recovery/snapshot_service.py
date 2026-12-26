from datetime import date, timedelta
from typing import Dict, Any, Optional

from backend.app.extensions import db
from backend.app.models.recovery.daily_recovery_snapshot import DailyRecoverySnapshot
from backend.app.services.recovery.constants import REQUIRED_SLEEP_MINUTES
from backend.app.services.recovery.recovery_score_service import RecoveryScoreService
from backend.app.services.recovery.habit_service import HabitService
from backend.app.services.training.model import TrainingModelService, parameters
from backend.app.utils import clock


def _naive_utc(moment):
    # The snapshot columns have no zone: without this PostgreSQL would store
    # the wall clock of its own session zone, which clients cannot tell apart.
    return clock.to_naive_utc(moment) if moment is not None else None


class SnapshotService:
    def __init__(self) -> None:
        self.scores = RecoveryScoreService()
        self.habits = HabitService()

    def update_snapshot(
        self,
        snapshot: DailyRecoverySnapshot,
        sleep_score: int,
        sleep_entry_data: Dict[str, Any],
        habit_score: int,
        training_score: int,
        energy_score: int,
        recovery_score: int,
    ) -> None:
        snapshot.sleep_score = sleep_score
        snapshot.sleep_duration_minutes = sleep_entry_data["duration"]
        snapshot.sleep_start = _naive_utc(sleep_entry_data["start"])
        snapshot.sleep_end = _naive_utc(sleep_entry_data["end"])
        snapshot.habit_score = habit_score
        snapshot.training_score = training_score
        snapshot.energy_score = energy_score
        snapshot.recovery_score = recovery_score

    def refresh_training_scores(self, user_id: int, changed_day: date) -> None:
        """Recalculate the training part of the saved days a changed workout reaches.

        Today's score is then worked out in full, as after a habit or a night.
        The sleep debt inside a saved score was not stored and cannot be worked
        out again for a past day, so there the score moves by as much as its
        weighted base does.
        """
        today = clock.today()
        last_day = changed_day + timedelta(days=parameters.TRAINING_READINESS_LOOKBACK_DAYS)
        snapshots = DailyRecoverySnapshot.query.filter(
            DailyRecoverySnapshot.user_id == user_id,
            DailyRecoverySnapshot.date.between(changed_day, last_day),
        ).all()
        if not snapshots:
            return
        scores = TrainingModelService.readiness_scores(user_id, [snapshot.date for snapshot in snapshots])

        for snapshot in snapshots:
            sleep, habits, training = snapshot.sleep_score, snapshot.habit_score, scores[snapshot.date]
            if snapshot.date == today:
                snapshot.recovery_score = self.scores.calculate_recovery_score(
                    user_id, REQUIRED_SLEEP_MINUTES, sleep, habits, training
                )
            else:
                before = self.scores.weighted_base(sleep, habits, snapshot.training_score)
                after = self.scores.weighted_base(sleep, habits, training)
                snapshot.recovery_score = max(0, min(100, snapshot.recovery_score + after - before))
            snapshot.training_score = training

        db.session.commit()

    def generate_snapshot(
        self,
        user_id: int,
        target_date: Optional[date] = None,
        last_training_days: int = 0,
    ) -> DailyRecoverySnapshot:
        today = target_date or clock.today()

        sleep_entry = self.scores.sleep_service.get_sleep_for_date(user_id, today)

        if sleep_entry:
            sleep_data = {
                "sleep_score": self.scores.calculate_sleep_score(
                    sleep_entry.duration_minutes
                ),
                "duration": sleep_entry.duration_minutes,
                "start": sleep_entry.sleep_start,
                "end": sleep_entry.sleep_end,
            }
            habit_score = self.scores.calculate_habit_score(user_id, target_date=today)
            training_score = self.scores.calculate_training_score(
                user_id, target_date=today
            )
            energy_score = self.scores.calculate_energy_score(
                sleep_data["sleep_score"], habit_score
            )
            recovery_score = self.scores.calculate_recovery_score(
                user_id,
                required_sleep_minutes=REQUIRED_SLEEP_MINUTES,
                sleep_score=sleep_data["sleep_score"],
                habit_score=habit_score,
                training_score=training_score,
                target_date=today,
            )
        else:
            sleep_data = {
                "sleep_score": None,
                "duration": None,
                "start": None,
                "end": None,
            }
            habit_score = self.scores.calculate_habit_score(user_id, target_date=today)
            training_score = self.scores.calculate_training_score(
                user_id, target_date=today
            )
            energy_score = None
            recovery_score = self.scores.calculate_recovery_score(
                user_id,
                required_sleep_minutes=REQUIRED_SLEEP_MINUTES,
                sleep_score=0,
                habit_score=habit_score,
                training_score=training_score,
                target_date=today,
            )

        snapshot = DailyRecoverySnapshot.query.filter_by(
            user_id=user_id, date=today
        ).first()

        if snapshot:
            self.update_snapshot(
                snapshot,
                (
                    sleep_data["sleep_score"]
                    if sleep_data["sleep_score"] is not None
                    else 0
                ),
                sleep_data,
                habit_score,
                training_score,
                energy_score if energy_score is not None else 0,
                recovery_score,
            )
        else:
            snapshot = DailyRecoverySnapshot(
                user_id=user_id,
                date=today,
                sleep_score=(
                    sleep_data["sleep_score"]
                    if sleep_data["sleep_score"] is not None
                    else 0
                ),
                sleep_duration_minutes=sleep_data["duration"],
                sleep_start=_naive_utc(sleep_data["start"]),
                sleep_end=_naive_utc(sleep_data["end"]),
                habit_score=habit_score,
                training_score=training_score,
                energy_score=energy_score if energy_score is not None else 0,
                recovery_score=recovery_score,
            )
            db.session.add(snapshot)

        db.session.commit()
        return snapshot

