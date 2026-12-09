from datetime import datetime, timezone
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import ConsentRecord, User, UserPreference, UserProfile
from app.models.personalization import DigitalTwinAttribute, PersonalMemory, UserFeedback
from app.models.system import AuditLog
from app.schemas.common import ApiResponse
from app.schemas.domains import TwinAttributeResponse, TwinAttributeUpsert

router = APIRouter()


class TwinDomainUpsert(BaseModel):
    namespace: str = Field(min_length=1, max_length=64)
    key: str = Field(min_length=1, max_length=80)
    value_json: Dict[str, Any] = Field(default_factory=dict)
    source: str = Field(default="explicit", pattern="^(explicit|feedback_inferred)$")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    consent_granted: bool = True


@router.get("/twin", response_model=ApiResponse[List[TwinAttributeResponse]])
async def list_twin_attributes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(DigitalTwinAttribute).where(
                DigitalTwinAttribute.user_id == current_user.id,
                DigitalTwinAttribute.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    return ApiResponse(
        data=[TwinAttributeResponse.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.put("/twin", response_model=ApiResponse[TwinAttributeResponse], status_code=status.HTTP_200_OK)
async def upsert_twin_attribute(
    payload: TwinAttributeUpsert,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = (
        await db.execute(
            select(DigitalTwinAttribute).where(
                DigitalTwinAttribute.user_id == current_user.id,
                DigitalTwinAttribute.namespace == payload.namespace,
                DigitalTwinAttribute.key == payload.key,
            )
        )
    ).scalar_one_or_none()
    if existing:
        existing.value_json = payload.value_json
        existing.deleted_at = None
        record = existing
    else:
        record = DigitalTwinAttribute(user_id=current_user.id, **payload.model_dump())
        db.add(record)
    await db.commit()
    await db.refresh(record)
    return ApiResponse(
        data=TwinAttributeResponse.model_validate(record),
        request_id=request_id_ctx.get("-"),
    )


@router.put("/twin/domain", response_model=ApiResponse[TwinAttributeResponse])
async def upsert_twin_domain(
    payload: TwinDomainUpsert,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    enriched = {
        **payload.value_json,
        "_meta": {
            "source": payload.source,
            "confidence": 1.0 if payload.source == "explicit" else payload.confidence,
            "consent_granted": payload.consent_granted,
        },
    }
    existing = (
        await db.execute(
            select(DigitalTwinAttribute).where(
                DigitalTwinAttribute.user_id == current_user.id,
                DigitalTwinAttribute.namespace == payload.namespace,
                DigitalTwinAttribute.key == payload.key,
            )
        )
    ).scalar_one_or_none()
    if existing:
        existing.value_json = enriched
        existing.deleted_at = None
        record = existing
    else:
        record = DigitalTwinAttribute(
            user_id=current_user.id,
            namespace=payload.namespace,
            key=payload.key,
            value_json=enriched,
        )
        db.add(record)
    await db.commit()
    await db.refresh(record)
    return ApiResponse(
        data=TwinAttributeResponse.model_validate(record),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/twin/overview", response_model=ApiResponse[dict])
async def get_twin_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = (
        await db.execute(select(UserProfile).where(UserProfile.user_id == current_user.id))
    ).scalar_one_or_none()
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == current_user.id))
    ).scalar_one_or_none()
    attrs = (
        await db.execute(
            select(DigitalTwinAttribute).where(
                DigitalTwinAttribute.user_id == current_user.id,
                DigitalTwinAttribute.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    memories = (
        await db.execute(
            select(PersonalMemory).where(
                PersonalMemory.user_id == current_user.id,
                PersonalMemory.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    feedback = (
        await db.execute(
            select(UserFeedback).where(
                UserFeedback.user_id == current_user.id,
                UserFeedback.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    consents = (
        await db.execute(
            select(ConsentRecord).where(ConsentRecord.user_id == current_user.id)
        )
    ).scalars().all()

    return ApiResponse(
        data={
            "profile": {
                "display_name": profile.display_name if profile else None,
                "location": profile.location if profile else None,
                "timezone_name": profile.timezone_name if profile else "UTC",
            },
            "preferences": {
                "primary_style": pref.primary_style if pref else None,
                "preferred_fit": pref.preferred_fit if pref else None,
                "neutral_colors": pref.neutral_colors if pref else [],
                "accent_colors": pref.accent_colors if pref else [],
                "occasions": pref.occasions if pref else [],
                "currency": pref.currency if pref else "INR",
                "theme_mode": pref.theme_mode if pref else "dark",
            },
            "attributes": [
                {
                    "id": a.id,
                    "namespace": a.namespace,
                    "key": a.key,
                    "value_json": a.value_json,
                    "updated_at": a.updated_at,
                }
                for a in attrs
            ],
            "memories": [
                {"id": m.id, "category": m.category, "summary": m.summary, "source": m.source, "confidence": m.confidence}
                for m in memories
            ],
            "feedback_history": [
                {"id": f.id, "entity_type": f.entity_type, "entity_id": f.entity_id, "signal": f.signal, "created_at": f.created_at}
                for f in feedback
            ],
            "consents": [
                {"id": c.id, "consent_type": c.consent_type, "granted": c.granted, "created_at": c.created_at}
                for c in consents
            ],
        },
        request_id=request_id_ctx.get("-"),
    )


@router.post("/twin/reset", response_model=ApiResponse[dict])
async def reset_personalization(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    attrs = (
        await db.execute(
            select(DigitalTwinAttribute).where(
                DigitalTwinAttribute.user_id == current_user.id,
                DigitalTwinAttribute.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    for a in attrs:
        a.deleted_at = now

    mems = (
        await db.execute(
            select(PersonalMemory).where(
                PersonalMemory.user_id == current_user.id,
                PersonalMemory.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    for m in mems:
        m.deleted_at = now

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="omnitwin.reset",
            resource_type="personalization",
            resource_id=current_user.id,
        )
    )
    await db.commit()
    return ApiResponse(data={"reset": True}, request_id=request_id_ctx.get("-"))


@router.get("/twin/export", response_model=ApiResponse[dict])
async def export_twin_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    overview = await get_twin_overview(current_user=current_user, db=db)
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="omnitwin.export",
            resource_type="personalization",
            resource_id=current_user.id,
        )
    )
    await db.commit()
    return ApiResponse(
        data={
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "user_id": current_user.id,
            "email": current_user.email,
            **overview.data,
        },
        request_id=request_id_ctx.get("-"),
    )
