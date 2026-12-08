import math
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.system import Notification
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.services.pulse_insights_service import (
    PULSE_CATEGORIES,
    compute_omni_insights,
    evaluate_pulse_for_user,
    get_or_create_pulse_prefs,
)

router = APIRouter()


class PulseNotificationOut(BaseModel):
    id: str
    channel: str
    category: str
    priority: str
    data_freshness: str
    title: str
    body: str
    is_read: bool
    read_at: Optional[datetime] = None
    dismissed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class PulsePreferencesUpdate(BaseModel):
    opt_in_enabled: Optional[bool] = None
    push_opt_in: Optional[bool] = None
    timezone_name: Optional[str] = Field(default=None, max_length=64)
    quiet_hours_start: Optional[int] = Field(default=None, ge=0, le=23)
    quiet_hours_end: Optional[int] = Field(default=None, ge=0, le=23)
    max_daily_notifications: Optional[int] = Field(default=None, ge=1, le=50)
    disabled_categories_json: Optional[List[str]] = None


@router.get("", response_model=PaginatedResponse[PulseNotificationOut])
async def list_notifications(
    include_dismissed: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Notification).where(
        Notification.user_id == current_user.id,
        Notification.deleted_at.is_(None),
    )
    if not include_dismissed:
        stmt = stmt.where(Notification.dismissed_at.is_(None))
    rows = (await db.execute(stmt.order_by(Notification.created_at.desc()))).scalars().all()
    total = len(rows)
    sliced = rows[(page - 1) * page_size : page * page_size]
    return PaginatedResponse(
        data=[PulseNotificationOut.model_validate(r) for r in sliced],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/{notification_id}/read", response_model=ApiResponse[PulseNotificationOut])
async def mark_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Notification)
    notif = await repo.get_owned(notification_id, current_user.id)
    notif.is_read = True
    notif.read_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(notif)
    return ApiResponse(
        data=PulseNotificationOut.model_validate(notif),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/{notification_id}/dismiss", response_model=ApiResponse[PulseNotificationOut])
async def dismiss_notification(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Notification)
    notif = await repo.get_owned(notification_id, current_user.id)
    notif.dismissed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(notif)
    return ApiResponse(
        data=PulseNotificationOut.model_validate(notif),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/pulse/preferences", response_model=ApiResponse[dict])
async def get_pulse_preferences(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pref = await get_or_create_pulse_prefs(current_user.id, db)
    return ApiResponse(
        data={
            "opt_in_enabled": pref.opt_in_enabled,
            "push_opt_in": pref.push_opt_in,
            "timezone_name": pref.timezone_name,
            "quiet_hours_start": pref.quiet_hours_start,
            "quiet_hours_end": pref.quiet_hours_end,
            "max_daily_notifications": pref.max_daily_notifications,
            "disabled_categories_json": pref.disabled_categories_json,
            "available_categories": PULSE_CATEGORIES,
        },
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/pulse/preferences", response_model=ApiResponse[dict])
async def update_pulse_preferences(
    payload: PulsePreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pref = await get_or_create_pulse_prefs(current_user.id, db)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(pref, k, v)
    await db.commit()
    await db.refresh(pref)
    return ApiResponse(
        data={
            "opt_in_enabled": pref.opt_in_enabled,
            "push_opt_in": pref.push_opt_in,
            "timezone_name": pref.timezone_name,
            "quiet_hours_start": pref.quiet_hours_start,
            "quiet_hours_end": pref.quiet_hours_end,
            "max_daily_notifications": pref.max_daily_notifications,
            "disabled_categories_json": pref.disabled_categories_json,
        },
        request_id=request_id_ctx.get("-"),
    )


@router.post("/pulse/evaluate", response_model=ApiResponse[dict])
async def evaluate_pulse(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await evaluate_pulse_for_user(current_user.id, db)
    return ApiResponse(data=res, request_id=request_id_ctx.get("-"))


@router.get("/insights", response_model=ApiResponse[dict])
async def get_omni_insights(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await compute_omni_insights(current_user.id, db)
    return ApiResponse(data=data, request_id=request_id_ctx.get("-"))
