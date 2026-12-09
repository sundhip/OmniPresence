from app.core.logging import logger
from app.worker.celery_app import celery_app


@celery_app.task(name="omnixperience.index_document_chunks")
def index_document_chunks(document_id: str) -> dict:
    logger.info("Background job: indexing document %s", document_id)
    return {"document_id": document_id, "status": "queued"}


@celery_app.task(name="omnixperience.extract_wardrobe_embedding")
def extract_wardrobe_embedding(wardrobe_item_id: str) -> dict:
    logger.info("Background job: extracting embedding for item %s", wardrobe_item_id)
    return {"wardrobe_item_id": wardrobe_item_id, "status": "queued"}
