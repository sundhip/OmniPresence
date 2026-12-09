import math
import re
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppError, NotFoundError
from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.knowledge import Document
from app.models.planning import CalendarEvent, Checklist, ChecklistItem, Reminder, Task
from app.models.wardrobe import WardrobeItem
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.services.finance_service import FinanceService
from app.services.outfit_engine import generate_outfit_recommendations

router = APIRouter()


class EventCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    location: Optional[str] = Field(default=None, max_length=240)
    starts_at: datetime
    ends_at: datetime
    timezone_name: str = Field(default="UTC", max_length=64)
    recurrence_rule: Optional[str] = Field(default=None, pattern="^(daily|weekly|monthly)$")
    occasion_type: str = Field(default="General", max_length=64)


class EventUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    location: Optional[str] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    timezone_name: Optional[str] = None
    occasion_type: Optional[str] = None


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    description: Optional[str]
    location: Optional[str]
    starts_at: datetime
    ends_at: datetime
    timezone_name: str
    recurrence_rule: Optional[str]
    occasion_type: str
    dress_code: Optional[str]
    readiness_score: int


class TaskCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")
    event_id: Optional[str] = None
    parent_task_id: Optional[str] = None
    due_at: Optional[datetime] = None


class TaskUpdateRequest(BaseModel):
    title: Optional[str] = None
    status: Optional[str] = Field(default=None, pattern="^(todo|in_progress|done)$")
    priority: Optional[str] = Field(default=None, pattern="^(low|medium|high)$")


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    event_id: Optional[str]
    parent_task_id: Optional[str]
    title: str
    status: str
    priority: str
    due_at: Optional[datetime]
    completed_at: Optional[datetime]


class ReminderCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    remind_at: datetime
    event_id: Optional[str] = None


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_id: Optional[str]
    title: str
    remind_at: datetime
    is_sent: bool


def _infer_dress_code(title: str, occasion: str) -> str:
    txt = f"{title} {occasion}".lower()
    if any(k in txt for k in ("interview", "presentation", "board", "executive", "formal")):
        return "Formal"
    if any(k in txt for k in ("wedding", "reception", "festive", "gala")):
        return "Festive"
    if any(k in txt for k in ("gym", "run", "trek", "workout")):
        return "Athletic"
    return "Smart Casual"


@router.get("/events", response_model=PaginatedResponse[EventOut])
async def list_events(
    q: Optional[str] = Query(default=None, max_length=120),
    tz: Optional[str] = Query(default=None, max_length=64),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(CalendarEvent).where(
        CalendarEvent.user_id == current_user.id, CalendarEvent.deleted_at.is_(None)
    )
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(CalendarEvent.title.ilike(like), CalendarEvent.location.ilike(like)))

    rows = list((await db.execute(stmt.order_by(CalendarEvent.starts_at.asc()))).scalars().all())
    if tz:
        try:
            target_tz = ZoneInfo(tz)
            for r in rows:
                s = r.starts_at if r.starts_at.tzinfo else r.starts_at.replace(tzinfo=timezone.utc)
                e = r.ends_at if r.ends_at.tzinfo else r.ends_at.replace(tzinfo=timezone.utc)
                r.starts_at = s.astimezone(target_tz)
                r.ends_at = e.astimezone(target_tz)
                r.timezone_name = tz
        except Exception as exc:
            raise AppError("INVALID_TIMEZONE", f"Unknown timezone '{tz}'.", 422) from exc

    total = len(rows)
    start = (page - 1) * page_size
    return PaginatedResponse(
        data=[EventOut.model_validate(r) for r in rows[start : start + page_size]],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/events", response_model=ApiResponse[EventOut], status_code=status.HTTP_201_CREATED)
async def create_event(
    payload: EventCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.ends_at <= payload.starts_at:
        raise AppError("INVALID_TIME_RANGE", "ends_at must be after starts_at.", 422)
    dress_code = _infer_dress_code(payload.title, payload.occasion_type)
    ev = CalendarEvent(
        user_id=current_user.id,
        dress_code=dress_code,
        **payload.model_dump(),
    )
    db.add(ev)
    await db.commit()
    await db.refresh(ev)
    return ApiResponse(data=EventOut.model_validate(ev), request_id=request_id_ctx.get("-"))


@router.patch("/events/{event_id}", response_model=ApiResponse[EventOut])
async def update_event(
    event_id: str,
    payload: EventUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, CalendarEvent)
    ev = await repo.get_owned(event_id, current_user.id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(ev, k, v)
    await db.commit()
    await db.refresh(ev)
    return ApiResponse(data=EventOut.model_validate(ev), request_id=request_id_ctx.get("-"))


@router.delete("/events/{event_id}", response_model=ApiResponse[dict])
async def delete_event(
    event_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, CalendarEvent)
    await repo.soft_delete_owned(event_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.get("/events/{event_id}/occurrences", response_model=ApiResponse[List[dict]])
async def expand_recurrence(
    event_id: str,
    count: int = Query(default=4, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, CalendarEvent)
    ev = await repo.get_owned(event_id, current_user.id)
    out = []
    cur_start, cur_end = ev.starts_at, ev.ends_at
    for i in range(count if ev.recurrence_rule else 1):
        out.append({"occurrence": i + 1, "starts_at": cur_start.isoformat(), "ends_at": cur_end.isoformat()})
        if ev.recurrence_rule == "daily":
            cur_start += timedelta(days=1)
            cur_end += timedelta(days=1)
        elif ev.recurrence_rule == "weekly":
            cur_start += timedelta(days=7)
            cur_end += timedelta(days=7)
        elif ev.recurrence_rule == "monthly":
            cur_start += timedelta(days=30)
            cur_end += timedelta(days=30)
    return ApiResponse(data=out, request_id=request_id_ctx.get("-"))


@router.get("/events/export.ics")
async def export_ics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(CalendarEvent).where(
                CalendarEvent.user_id == current_user.id, CalendarEvent.deleted_at.is_(None)
            )
        )
    ).scalars().all()

    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//omniXperience//OmniPlan//EN"]
    for ev in rows:
        dt_fmt = "%Y%m%dT%H%M%SZ"
        s = ev.starts_at if ev.starts_at.tzinfo else ev.starts_at.replace(tzinfo=timezone.utc)
        e = ev.ends_at if ev.ends_at.tzinfo else ev.ends_at.replace(tzinfo=timezone.utc)
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:{ev.id}@omnixperience",
                f"SUMMARY:{ev.title}",
                f"DTSTART:{s.astimezone(timezone.utc).strftime(dt_fmt)}",
                f"DTEND:{e.astimezone(timezone.utc).strftime(dt_fmt)}",
                f"LOCATION:{ev.location or ''}",
                "END:VEVENT",
            ]
        )
    lines.append("END:VCALENDAR")
    return Response(
        content="\r\n".join(lines),
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=omniplan.ics"},
    )


@router.post("/events/import.ics", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def import_ics(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw = (await file.read()).decode("utf-8", errors="replace")
    blocks = re.findall(r"BEGIN:VEVENT(.*?)END:VEVENT", raw, flags=re.DOTALL)
    imported = 0
    for blk in blocks:
        m_sum = re.search(r"SUMMARY:(.*)", blk)
        title = (m_sum.group(1).strip() if m_sum else "Imported Event")[:200]
        now = datetime.now(timezone.utc)
        db.add(
            CalendarEvent(
                user_id=current_user.id,
                title=title,
                starts_at=now + timedelta(hours=2),
                ends_at=now + timedelta(hours=3),
                occasion_type="General",
                dress_code=_infer_dress_code(title, "General"),
            )
        )
        imported += 1
    await db.commit()
    return ApiResponse(data={"imported": imported}, request_id=request_id_ctx.get("-"))


@router.post("/events/{event_id}/prepare", response_model=ApiResponse[dict])
async def prepare_event(
    event_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Cross-module OmniLink preparation without mutating reminders without consent."""
    repo = UserScopedRepository(db, CalendarEvent)
    ev = await repo.get_owned(event_id, current_user.id)

    wardrobe = list(
        (
            await db.execute(
                select(WardrobeItem).where(
                    WardrobeItem.user_id == current_user.id, WardrobeItem.deleted_at.is_(None)
                )
            )
        )
        .scalars()
        .all()
    )
    recs = generate_outfit_recommendations(
        wardrobe, occasion=ev.dress_code or ev.occasion_type, limit=1
    )

    month = datetime.now(timezone.utc).strftime("%Y-%m")
    budget_summary = await FinanceService(db).get_monthly_summary(current_user.id, month)

    docs = (
        await db.execute(
            select(Document).where(Document.user_id == current_user.id, Document.deleted_at.is_(None))
        )
    ).scalars().all()
    matching_docs = [
        {"id": d.id, "title": d.title}
        for d in docs
        if any(w.lower() in d.title.lower() for w in ev.title.split() if len(w) > 3)
    ]

    # Create or load checklist
    existing_cl = (
        await db.execute(
            select(Checklist)
            .options(selectinload(Checklist.items))
            .where(Checklist.event_id == ev.id, Checklist.user_id == current_user.id)
        )
    ).scalar_one_or_none()

    if not existing_cl:
        existing_cl = Checklist(
            user_id=current_user.id,
            event_id=ev.id,
            title=f"Preparation: {ev.title}",
        )
        db.add(existing_cl)
        await db.flush()
        defaults = [
            f"Confirm {ev.dress_code or 'appropriate'} outfit",
            "Check weather & pack umbrella/layers if needed",
            f"Plan transit to {ev.location or 'venue'} (leave 30m early)",
            "Review supporting notes & documents",
        ]
        for idx, label in enumerate(defaults):
            db.add(
                ChecklistItem(
                    user_id=current_user.id,
                    checklist_id=existing_cl.id,
                    label=label,
                    sort_order=idx,
                )
            )
        await db.commit()
        existing_cl = (
            await db.execute(
                select(Checklist)
                .options(selectinload(Checklist.items))
                .where(Checklist.id == existing_cl.id)
            )
        ).scalar_one()

    return ApiResponse(
        data={
            "event_id": ev.id,
            "dress_code": ev.dress_code,
            "outfit_suggestion": (
                {"items": [i.name for i in recs[0].items], "explanation": recs[0].explanation}
                if recs
                else None
            ),
            "remaining_budget_minor": budget_summary.remaining_budget_minor,
            "matching_documents": matching_docs,
            "suggested_departure": (ev.starts_at - timedelta(minutes=35)).isoformat(),
            "checklist": [
                {"id": ci.id, "label": ci.label, "is_checked": ci.is_checked}
                for ci in existing_cl.items
            ],
            "readiness_score": ev.readiness_score,
        },
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/checklist-items/{item_id}", response_model=ApiResponse[dict])
async def toggle_checklist_item(
    item_id: str,
    is_checked: bool = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ci = (
        await db.execute(
            select(ChecklistItem).where(
                ChecklistItem.id == item_id, ChecklistItem.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not ci:
        raise NotFoundError("ChecklistItem")
    ci.is_checked = is_checked
    await db.flush()

    cl = (
        await db.execute(
            select(Checklist).options(selectinload(Checklist.items)).where(Checklist.id == ci.checklist_id)
        )
    ).scalar_one()
    done_cnt = sum(1 for x in cl.items if x.is_checked)
    score = round((done_cnt * 100) / len(cl.items)) if cl.items else 0
    if cl.event_id:
        ev = (
            await db.execute(select(CalendarEvent).where(CalendarEvent.id == cl.event_id))
        ).scalar_one_or_none()
        if ev:
            ev.readiness_score = score
    await db.commit()
    return ApiResponse(
        data={"id": ci.id, "is_checked": ci.is_checked, "readiness_score": score},
        request_id=request_id_ctx.get("-"),
    )


@router.get("/tasks", response_model=ApiResponse[List[TaskOut]])
async def list_tasks(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Task).where(Task.user_id == current_user.id, Task.deleted_at.is_(None))
        )
    ).scalars().all()
    return ApiResponse(data=[TaskOut.model_validate(r) for r in rows], request_id=request_id_ctx.get("-"))


@router.post("/tasks", response_model=ApiResponse[TaskOut], status_code=status.HTTP_201_CREATED)
async def create_task(
    payload: TaskCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.parent_task_id:
        await UserScopedRepository(db, Task).get_owned(payload.parent_task_id, current_user.id)
    repo = UserScopedRepository(db, Task)
    task = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(data=TaskOut.model_validate(task), request_id=request_id_ctx.get("-"))


@router.patch("/tasks/{task_id}", response_model=ApiResponse[TaskOut])
async def update_task(
    task_id: str,
    payload: TaskUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Task)
    task = await repo.get_owned(task_id, current_user.id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(task, k, v)
    if payload.status == "done":
        task.completed_at = datetime.now(timezone.utc)
    elif payload.status in ("todo", "in_progress"):
        task.completed_at = None
    await db.commit()
    await db.refresh(task)
    return ApiResponse(data=TaskOut.model_validate(task), request_id=request_id_ctx.get("-"))


@router.delete("/tasks/{task_id}", response_model=ApiResponse[dict])
async def delete_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await UserScopedRepository(db, Task).soft_delete_owned(task_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.get("/reminders", response_model=ApiResponse[List[ReminderOut]])
async def list_reminders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Reminder).where(Reminder.user_id == current_user.id, Reminder.deleted_at.is_(None))
        )
    ).scalars().all()
    return ApiResponse(data=[ReminderOut.model_validate(r) for r in rows], request_id=request_id_ctx.get("-"))


@router.post("/reminders", response_model=ApiResponse[ReminderOut], status_code=status.HTTP_201_CREATED)
async def create_reminder(
    payload: ReminderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Reminder)
    rem = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(data=ReminderOut.model_validate(rem), request_id=request_id_ctx.get("-"))
