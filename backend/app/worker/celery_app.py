from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "omnixperience_worker",
    broker=settings.CELERY_BROKER_URL or settings.REDIS_URL or "memory://",
    backend=settings.CELERY_RESULT_BACKEND or settings.REDIS_URL or "cache+memory://",
)

celery_app.conf.update(
    task_always_eager=settings.CELERY_TASK_ALWAYS_EAGER,
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
)
