"""Gunicorn hooks: the email outbox and the reminders run inside each web worker.

Gunicorn reads ./gunicorn.conf.py by itself, so the start command (Procfile,
Railway) stays as it is. Only hooks live here; every setting still comes
from the command line.

The outbox is the email_outbox table; the thread is only its executor, so
stopping or killing a worker loses no email (backend/app/services/email_outbox.py).
"""


def post_worker_init(worker):
    from backend.app.services import email_outbox, reminder_service

    email_outbox.start_worker(worker.wsgi)
    reminder_service.start_worker(worker.wsgi)


def worker_exit(server, worker):
    from backend.app.services import email_outbox, reminder_service

    email_outbox.stop_worker(timeout=10)
    reminder_service.stop_worker(timeout=10)
