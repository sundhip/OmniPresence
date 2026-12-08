import math
from datetime import datetime, timezone
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppError, NotFoundError
from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.outfits import WearHistory
from app.models.wardrobe import (
    LaundryRecord,
    WardrobeEmbedding,
    WardrobeImage,
    WardrobeItem,
    WardrobeProcessingJob,
)
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.schemas.wardrobe import (
    LaundryUpdateRequest,
    ProcessingJobResponse,
    WardrobeAnalyticsResponse,
    WardrobeItemCreate,
    WardrobeItemResponse,
    WardrobeItemUpdate,
    WearLogRequest,
    WearLogResponse,
)
from app.services.storage_service import storage_service
from app.services.vision_pipeline import analyze_garment_image, cosine_similarity

router = APIRouter()


def _serialize_item(item: WardrobeItem, images: Optional[List[WardrobeImage]] = None) -> WardrobeItemResponse:
    cpw: Optional[int] = None
    if item.purchase_price_minor is not None:
        cpw = (
            item.purchase_price_minor // item.wear_count
            if item.wear_count > 0
            else item.purchase_price_minor
        )
    orig_id = None
    proc_id = None
    for img in images or []:
        if img.image_kind == "processed" and not proc_id:
            proc_id = img.id
        elif not orig_id:
            orig_id = img.id

    base = WardrobeItemResponse.model_validate(item)
    base.cost_per_wear_minor = cpw
    base.primary_image_id = orig_id
    base.processed_image_id = proc_id
    return base


@router.get("", response_model=PaginatedResponse[WardrobeItemResponse])
async def list_wardrobe_items(
    q: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None),
    color: Optional[str] = Query(default=None),
    season: Optional[str] = Query(default=None),
    availability_status: Optional[str] = Query(default=None),
    collection: Optional[str] = Query(default=None),
    favorite: Optional[bool] = Query(default=None),
    include_archived: bool = Query(default=False),
    sort_by: str = Query(default="created_at", pattern="^(created_at|wear_count|name)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(WardrobeItem)
        .options(selectinload(WardrobeItem.images))
        .where(WardrobeItem.user_id == current_user.id, WardrobeItem.deleted_at.is_(None))
    )
    if not include_archived:
        stmt = stmt.where(WardrobeItem.archived_at.is_(None))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                WardrobeItem.name.ilike(like),
                WardrobeItem.brand.ilike(like),
                WardrobeItem.primary_color.ilike(like),
                WardrobeItem.macro_category.ilike(like),
            )
        )
    if category:
        stmt = stmt.where(WardrobeItem.macro_category == category)
    if color:
        stmt = stmt.where(WardrobeItem.primary_color == color)
    if season:
        stmt = stmt.where(WardrobeItem.season == season)
    if availability_status:
        stmt = stmt.where(WardrobeItem.availability_status == availability_status)
    if collection:
        stmt = stmt.where(WardrobeItem.collection_name == collection)
    if favorite is not None:
        stmt = stmt.where(WardrobeItem.is_favorite.is_(favorite))

    order_col = {
        "created_at": WardrobeItem.created_at.desc(),
        "wear_count": WardrobeItem.wear_count.desc(),
        "name": WardrobeItem.name.asc(),
    }[sort_by]

    all_rows = list((await db.execute(stmt.order_by(order_col))).scalars().all())
    total = len(all_rows)
    start = (page - 1) * page_size
    page_rows = all_rows[start : start + page_size]

    return PaginatedResponse(
        data=[_serialize_item(r, r.images) for r in page_rows],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/analytics", response_model=ApiResponse[WardrobeAnalyticsResponse])
async def wardrobe_analytics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(WardrobeItem).where(
                WardrobeItem.user_id == current_user.id,
                WardrobeItem.deleted_at.is_(None),
            )
        )
    ).scalars().all()

    by_category: Dict[str, int] = {}
    by_color: Dict[str, int] = {}
    total_val = 0
    cpw_values: List[int] = []
    avail = 0
    laundry = 0
    archived = 0

    for item in rows:
        if item.archived_at is not None or item.availability_status == "archived":
            archived += 1
        elif item.availability_status in ("in_laundry", "dry_cleaning"):
            laundry += 1
        else:
            avail += 1
        by_category[item.macro_category] = by_category.get(item.macro_category, 0) + 1
        by_color[item.primary_color] = by_color.get(item.primary_color, 0) + 1
        if item.purchase_price_minor is not None:
            total_val += item.purchase_price_minor
            cpw_values.append(
                item.purchase_price_minor // item.wear_count
                if item.wear_count > 0
                else item.purchase_price_minor
            )

    avg_cpw = sum(cpw_values) // len(cpw_values) if cpw_values else None
    return ApiResponse(
        data=WardrobeAnalyticsResponse(
            total_items=len(rows),
            available_items=avail,
            in_laundry_items=laundry,
            archived_items=archived,
            total_value_minor=total_val,
            average_cost_per_wear_minor=avg_cpw,
            by_category=by_category,
            by_color=by_color,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/semantic-search", response_model=ApiResponse[List[WardrobeItemResponse]])
async def semantic_search(
    query: str = Query(min_length=1, max_length=160),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    tokens = [t.lower() for t in query.split() if t.strip()]
    items = (
        await db.execute(
            select(WardrobeItem)
            .options(selectinload(WardrobeItem.images))
            .where(
                WardrobeItem.user_id == current_user.id,
                WardrobeItem.deleted_at.is_(None),
                WardrobeItem.archived_at.is_(None),
            )
        )
    ).scalars().all()

    scored = []
    for item in items:
        haystack = " ".join(
            [
                item.name,
                item.macro_category,
                item.subcategory or "",
                item.primary_color,
                " ".join(item.secondary_colors or []),
                item.pattern,
                item.material or "",
                item.season,
                " ".join(item.occasions or []),
            ]
        ).lower()
        score = sum(1 for t in tokens if t in haystack)
        if score > 0:
            scored.append((score, item))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return ApiResponse(
        data=[_serialize_item(item, item.images) for _, item in scored[:20]],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/jobs", response_model=ApiResponse[ProcessingJobResponse], status_code=status.HTTP_201_CREATED)
async def create_processing_job(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw = await file.read()
    orig_key, _mime, _size = storage_service.put_object(
        user_id=current_user.id,
        namespace="wardrobe-raw",
        content=raw,
        mime_type=file.content_type or "application/octet-stream",
    )

    job = WardrobeProcessingJob(
        user_id=current_user.id,
        status="detecting",
        filename=file.filename or "garment.png",
        original_storage_key=orig_key,
    )
    db.add(job)
    await db.flush()

    try:
        analysis = analyze_garment_image(raw, filename_hint=job.filename)
        proc_key, _, _ = storage_service.put_object(
            user_id=current_user.id,
            namespace="wardrobe-processed",
            content=analysis["processed_png_bytes"],
            mime_type="image/png",
        )
        job.processed_storage_key = proc_key
        job.detections_json = analysis["detections"]
        job.predicted_attributes_json = {
            "name": (job.filename.rsplit(".", 1)[0]).replace("_", " ").replace("-", " ").title() or "New Garment",
            "macro_category": analysis["macro_category"],
            "subcategory": analysis["subcategory"],
            "category_confidence": analysis["category_confidence"],
            "primary_color": analysis["primary_color"],
            "secondary_colors": analysis["secondary_colors"],
            "primary_hex": analysis["primary_hex"],
            "pattern": analysis["pattern"],
            "material": analysis["material"],
            "material_confidence": analysis["material_confidence"],
            "attributes_verified": False,
            "embedding": analysis["embedding"],
        }

        # Duplicate / near-duplicate detection against user's existing items
        existing_embs = (
            await db.execute(
                select(WardrobeEmbedding, WardrobeItem)
                .join(WardrobeItem, WardrobeEmbedding.wardrobe_item_id == WardrobeItem.id)
                .where(
                    WardrobeEmbedding.user_id == current_user.id,
                    WardrobeItem.deleted_at.is_(None),
                )
            )
        ).all()

        dupes = []
        for emb_row, item_row in existing_embs:
            if emb_row.embedding:
                sim = cosine_similarity(analysis["embedding"], emb_row.embedding)
                if sim >= 0.88:
                    dupes.append(
                        {"item_id": item_row.id, "name": item_row.name, "similarity": sim}
                    )
        job.duplicate_candidates_json = dupes
        job.status = "ready_for_review"
    except Exception as exc:
        job.status = "failed"
        job.error_message = str(exc)

    await db.commit()
    await db.refresh(job)
    return ApiResponse(
        data=ProcessingJobResponse.model_validate(job),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/jobs/{job_id}/cancel", response_model=ApiResponse[ProcessingJobResponse])
async def cancel_processing_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeProcessingJob)
    job = await repo.get_owned(job_id, current_user.id)
    job.status = "cancelled"
    await db.commit()
    await db.refresh(job)
    return ApiResponse(
        data=ProcessingJobResponse.model_validate(job),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/jobs/{job_id}/confirm", response_model=ApiResponse[WardrobeItemResponse], status_code=status.HTTP_201_CREATED)
async def confirm_processing_job(
    job_id: str,
    payload: WardrobeItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeProcessingJob)
    job = await repo.get_owned(job_id, current_user.id)
    if job.status == "cancelled":
        raise AppError("JOB_CANCELLED", "Cannot confirm a cancelled processing job.", 409)

    item = WardrobeItem(user_id=current_user.id, **payload.model_dump())
    db.add(item)
    await db.flush()

    orig_bytes = storage_service.get_object(job.original_storage_key)
    db.add(
        WardrobeImage(
            user_id=current_user.id,
            wardrobe_item_id=item.id,
            storage_key=job.original_storage_key,
            image_kind="original",
            mime_type="image/png",
            byte_size=len(orig_bytes),
            is_primary=True,
        )
    )
    if job.processed_storage_key:
        proc_bytes = storage_service.get_object(job.processed_storage_key)
        db.add(
            WardrobeImage(
                user_id=current_user.id,
                wardrobe_item_id=item.id,
                storage_key=job.processed_storage_key,
                image_kind="processed",
                mime_type="image/png",
                byte_size=len(proc_bytes),
                is_primary=False,
            )
        )

    emb_vec = job.predicted_attributes_json.get("embedding")
    if isinstance(emb_vec, list):
        db.add(
            WardrobeEmbedding(
                user_id=current_user.id,
                wardrobe_item_id=item.id,
                model_name="deterministic-color-hist-v1",
                embedding=emb_vec,
            )
        )

    job.saved_item_id = item.id
    job.status = "completed"
    await db.commit()

    saved = (
        await db.execute(
            select(WardrobeItem)
            .options(selectinload(WardrobeItem.images))
            .where(WardrobeItem.id == item.id)
        )
    ).scalar_one()
    return ApiResponse(
        data=_serialize_item(saved, saved.images),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/assets/{image_id}")
async def get_wardrobe_asset(
    image_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    img = (
        await db.execute(
            select(WardrobeImage).where(
                WardrobeImage.id == image_id,
                WardrobeImage.user_id == current_user.id,
                WardrobeImage.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if not img:
        raise NotFoundError("WardrobeImage")
    content = storage_service.get_object(img.storage_key)
    return Response(content=content, media_type=img.mime_type)


@router.post("", response_model=ApiResponse[WardrobeItemResponse], status_code=status.HTTP_201_CREATED)
async def create_wardrobe_item(
    payload: WardrobeItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    item = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(
        data=_serialize_item(item, []),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/{item_id}", response_model=ApiResponse[WardrobeItemResponse])
async def get_wardrobe_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    item = (
        await db.execute(
            select(WardrobeItem)
            .options(selectinload(WardrobeItem.images))
            .where(
                WardrobeItem.id == item_id,
                WardrobeItem.user_id == current_user.id,
                WardrobeItem.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if not item:
        raise NotFoundError("WardrobeItem")
    return ApiResponse(
        data=_serialize_item(item, item.images),
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/{item_id}", response_model=ApiResponse[WardrobeItemResponse])
async def update_wardrobe_item(
    item_id: str,
    payload: WardrobeItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    item = await repo.get_owned(item_id, current_user.id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    await db.commit()
    await db.refresh(item)
    return ApiResponse(
        data=_serialize_item(item, []),
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/{item_id}", response_model=ApiResponse[dict])
async def delete_wardrobe_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    await repo.soft_delete_owned(item_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.post("/{item_id}/archive", response_model=ApiResponse[WardrobeItemResponse])
async def archive_wardrobe_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    item = await repo.get_owned(item_id, current_user.id)
    item.archived_at = datetime.now(timezone.utc)
    item.availability_status = "archived"
    await db.commit()
    await db.refresh(item)
    return ApiResponse(data=_serialize_item(item, []), request_id=request_id_ctx.get("-"))


@router.post("/{item_id}/restore", response_model=ApiResponse[WardrobeItemResponse])
async def restore_wardrobe_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    item = await repo.get_owned(item_id, current_user.id)
    item.archived_at = None
    item.availability_status = "available"
    await db.commit()
    await db.refresh(item)
    return ApiResponse(data=_serialize_item(item, []), request_id=request_id_ctx.get("-"))


@router.post("/{item_id}/wear", response_model=ApiResponse[WardrobeItemResponse])
async def log_wear(
    item_id: str,
    payload: WearLogRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    item = await repo.get_owned(item_id, current_user.id)
    now = datetime.now(timezone.utc)
    item.wear_count += 1
    item.last_worn_at = now
    db.add(
        WearHistory(
            user_id=current_user.id,
            wardrobe_item_id=item.id,
            worn_at=now,
            occasion=payload.occasion,
            rating=payload.rating,
        )
    )
    await db.commit()
    await db.refresh(item)
    return ApiResponse(data=_serialize_item(item, []), request_id=request_id_ctx.get("-"))


@router.get("/{item_id}/wear-history", response_model=ApiResponse[List[WearLogResponse]])
async def get_wear_history(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    await repo.get_owned(item_id, current_user.id)
    rows = (
        await db.execute(
            select(WearHistory)
            .where(
                WearHistory.user_id == current_user.id,
                WearHistory.wardrobe_item_id == item_id,
                WearHistory.deleted_at.is_(None),
            )
            .order_by(WearHistory.worn_at.desc())
        )
    ).scalars().all()
    return ApiResponse(
        data=[WearLogResponse.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/{item_id}/images", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def upload_wardrobe_image(
    item_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    await repo.get_owned(item_id, current_user.id)
    raw = await file.read()
    key, mime_type, byte_size = storage_service.put_object(
        user_id=current_user.id,
        namespace="wardrobe",
        content=raw,
        mime_type=file.content_type or "application/octet-stream",
    )
    img = WardrobeImage(
        user_id=current_user.id,
        wardrobe_item_id=item_id,
        storage_key=key,
        image_kind="original",
        mime_type=mime_type,
        byte_size=byte_size,
    )
    db.add(img)
    await db.commit()
    return ApiResponse(
        data={"id": img.id, "storage_key": key, "mime_type": mime_type, "byte_size": byte_size},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/{item_id}/laundry", response_model=ApiResponse[WardrobeItemResponse])
async def update_laundry_status(
    item_id: str,
    payload: LaundryUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WardrobeItem)
    item = await repo.get_owned(item_id, current_user.id)
    item.availability_status = payload.status
    db.add(
        LaundryRecord(
            user_id=current_user.id,
            wardrobe_item_id=item.id,
            status=payload.status,
            notes=payload.notes,
            started_at=datetime.now(timezone.utc),
            completed_at=datetime.now(timezone.utc) if payload.status == "available" else None,
        )
    )
    await db.commit()
    await db.refresh(item)
    return ApiResponse(data=_serialize_item(item, []), request_id=request_id_ctx.get("-"))
