import json
import math
from typing import List
from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError, NotFoundError
from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import ConsentRecord, User
from app.models.outfits import GeneratedAsset, Outfit, OutfitItem, TryOnJob
from app.models.personalization import UserFeedback
from app.models.wardrobe import WardrobeItem
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.schemas.domains import OutfitCreate, OutfitResponse
from app.schemas.outfits import (
    CapsuleRequest,
    OutfitCandidateDto,
    OutfitFeedbackRequest,
    OutfitRecommendRequest,
    TryOnJobResponse,
)
from app.services.outfit_engine import (
    build_capsule_wardrobe,
    generate_outfit_recommendations,
)
from app.services.storage_service import storage_service
from app.services.tryon_service import render_tryon_approximation

router = APIRouter()


@router.get("", response_model=PaginatedResponse[OutfitResponse])
async def list_outfits(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Outfit)
    rows, total = await repo.list_owned(current_user.id, page=page, page_size=page_size)
    return PaginatedResponse(
        data=[OutfitResponse.model_validate(r) for r in rows],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("", response_model=ApiResponse[OutfitResponse], status_code=status.HTTP_201_CREATED)
async def create_outfit(
    payload: OutfitCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    item_repo = UserScopedRepository(db, WardrobeItem)
    for wid in payload.item_ids:
        item = await item_repo.get_owned(wid, current_user.id)
        if item.availability_status != "available":
            raise AppError(
                "ITEM_UNAVAILABLE",
                f"Garment '{item.name}' is currently {item.availability_status}.",
                409,
            )

    outfit = Outfit(user_id=current_user.id, name=payload.name, occasion=payload.occasion)
    db.add(outfit)
    await db.flush()

    for idx, wid in enumerate(payload.item_ids):
        db.add(
            OutfitItem(
                user_id=current_user.id,
                outfit_id=outfit.id,
                wardrobe_item_id=wid,
                slot_role=f"slot_{idx}",
            )
        )
    await db.commit()
    await db.refresh(outfit)
    return ApiResponse(
        data=OutfitResponse.model_validate(outfit),
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/{outfit_id}", response_model=ApiResponse[dict])
async def delete_outfit(
    outfit_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Outfit)
    await repo.soft_delete_owned(outfit_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.post("/recommend", response_model=ApiResponse[List[OutfitCandidateDto]])
async def recommend_outfits(
    payload: OutfitRecommendRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    items = list(
        (
            await db.execute(
                select(WardrobeItem).where(
                    WardrobeItem.user_id == current_user.id,
                    WardrobeItem.deleted_at.is_(None),
                )
            )
        )
        .scalars()
        .all()
    )

    ranked = generate_outfit_recommendations(
        eligible_items=items,
        occasion=payload.occasion,
        temp_c=payload.temp_c,
        rain_expected=payload.rain_expected,
        locked_item_ids=payload.locked_item_ids,
        weights=payload.weights,
        limit=payload.limit,
    )
    return ApiResponse(
        data=[
            OutfitCandidateDto(
                item_ids=[it.id for it in c.items],
                item_names=[it.name for it in c.items],
                total_score=c.total_score,
                breakdown=c.breakdown,
                explanation=c.explanation,
            )
            for c in ranked
        ],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/capsule", response_model=ApiResponse[dict])
async def generate_capsule(
    payload: CapsuleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    items = list(
        (
            await db.execute(
                select(WardrobeItem).where(
                    WardrobeItem.user_id == current_user.id,
                    WardrobeItem.deleted_at.is_(None),
                )
            )
        )
        .scalars()
        .all()
    )
    chosen, note = build_capsule_wardrobe(items, max_items=payload.max_items)
    return ApiResponse(
        data={
            "days": payload.days,
            "note": note,
            "items": [{"id": i.id, "name": i.name, "category": i.macro_category} for i in chosen],
        },
        request_id=request_id_ctx.get("-"),
    )


@router.post("/{outfit_id}/feedback", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def record_outfit_feedback(
    outfit_id: str,
    payload: OutfitFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Outfit)
    await repo.get_owned(outfit_id, current_user.id)
    fb = UserFeedback(
        user_id=current_user.id,
        entity_type="outfit",
        entity_id=outfit_id,
        signal=payload.signal,
        comment=payload.comment,
    )
    db.add(fb)
    await db.commit()
    return ApiResponse(
        data={"id": fb.id, "signal": fb.signal},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/try-on", response_model=ApiResponse[TryOnJobResponse], status_code=status.HTTP_201_CREATED)
async def create_tryon_job(
    person_image: UploadFile = File(...),
    garment_ids_json: str = Form(default="[]"),
    consent_granted: bool = Form(default=False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not consent_granted:
        raise AppError(
            "CONSENT_REQUIRED",
            "Explicit consent is required before uploading a person photo for virtual try-on.",
            403,
        )

    try:
        garment_ids = json.loads(garment_ids_json)
        if not isinstance(garment_ids, list):
            raise ValueError()
    except Exception as exc:
        raise AppError("INVALID_GARMENTS", "garment_ids_json must be a JSON array.", 422) from exc

    item_repo = UserScopedRepository(db, WardrobeItem)
    garment_names: List[str] = []
    for gid in garment_ids:
        g = await item_repo.get_owned(str(gid), current_user.id)
        garment_names.append(g.name)

    raw_person = await person_image.read()
    person_key, _, _ = storage_service.put_object(
        user_id=current_user.id,
        namespace="tryon-person",
        content=raw_person,
        mime_type=person_image.content_type or "application/octet-stream",
    )

    db.add(
        ConsentRecord(
            user_id=current_user.id,
            consent_type="virtual_try_on_photo",
            granted=True,
            policy_version="2.0.0",
        )
    )

    job = TryOnJob(
        user_id=current_user.id,
        status="processing",
        input_manifest={"person_key": person_key, "garment_ids": garment_ids},
    )
    db.add(job)
    await db.flush()

    preview_bytes = render_tryon_approximation(raw_person, garment_names)
    preview_key, mime, _ = storage_service.put_object(
        user_id=current_user.id,
        namespace="tryon-preview",
        content=preview_bytes,
        mime_type="image/png",
    )
    asset = GeneratedAsset(
        user_id=current_user.id,
        try_on_job_id=job.id,
        asset_type="tryon_approximation",
        storage_key=preview_key,
        mime_type=mime,
    )
    db.add(asset)
    job.status = "completed"
    await db.commit()
    await db.refresh(job)

    resp = TryOnJobResponse.model_validate(job)
    resp.result_asset_id = asset.id
    return ApiResponse(data=resp, request_id=request_id_ctx.get("-"))


@router.get("/try-on", response_model=ApiResponse[List[TryOnJobResponse]])
async def list_tryon_jobs(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(TryOnJob)
            .where(TryOnJob.user_id == current_user.id, TryOnJob.deleted_at.is_(None))
            .order_by(TryOnJob.created_at.desc())
        )
    ).scalars().all()
    return ApiResponse(
        data=[TryOnJobResponse.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.get("/try-on/assets/{asset_id}")
async def get_tryon_asset(
    asset_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    asset = (
        await db.execute(
            select(GeneratedAsset).where(
                GeneratedAsset.id == asset_id,
                GeneratedAsset.user_id == current_user.id,
                GeneratedAsset.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if not asset:
        raise NotFoundError("GeneratedAsset")
    return Response(content=storage_service.get_object(asset.storage_key), media_type=asset.mime_type)


@router.delete("/try-on/{job_id}", response_model=ApiResponse[dict])
async def delete_tryon_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, TryOnJob)
    await repo.soft_delete_owned(job_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))
