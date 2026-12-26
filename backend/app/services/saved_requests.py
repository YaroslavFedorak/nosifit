"""Saves that may arrive twice but must be stored once.

A client cannot tell a save that failed from one whose answer was lost, so it
sends it again. It names the save with a ``client_key``; the key is stored in
the same transaction as the data, so either both are there or neither is.
"""

from datetime import datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert

from backend.app.extensions import db
from backend.app.models.saved_request import SavedRequest

# Clients repeat a save within minutes; older keys are only clutter.
KEPT_FOR = timedelta(days=1)


def _named(user_id, action, key):
    return (
        SavedRequest.user_id == user_id,
        SavedRequest.action == action,
        SavedRequest.client_key == key,
    )


def claim(user_id, action, key):
    """Take ``key`` for this save, or return the result of the one that has it.

    None means that the caller goes on and stores its data. A second request
    waits here until the transaction of the first one has ended. No commit:
    the caller's own commit stores the key.
    """
    if key is None:
        return None
    db.session.execute(
        delete(SavedRequest)
        .where(SavedRequest.user_id == user_id, SavedRequest.created_at < datetime.utcnow() - KEPT_FOR)
        .execution_options(synchronize_session=False)
    )
    taken = db.session.execute(
        insert(SavedRequest)
        .values(user_id=user_id, action=action, client_key=key, created_at=datetime.utcnow())
        .on_conflict_do_nothing(constraint="uq_saved_requests_user_action_key")
        .returning(SavedRequest.id)
    ).scalar()
    if taken is not None:
        return None
    return db.session.execute(select(SavedRequest.result).where(*_named(user_id, action, key))).scalar()


def record(user_id, action, key, result):
    """Keep what a repeat of this save needs to be answered; no commit."""
    if key is None:
        return
    db.session.execute(
        update(SavedRequest)
        .where(*_named(user_id, action, key))
        .values(result=result)
        .execution_options(synchronize_session=False)
    )
