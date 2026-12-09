import math
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.mobility import Journey, SavedLocation
from app.models.planning import CalendarEvent
from app.models.wardrobe import WardrobeItem
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.schemas.domains import SavedLocationCreate, SavedLocationResponse
from app.services.finance_service import FinanceService
from app.services.outfit_engine import generate_outfit_recommendations
from app.services.transit_service import (
    build_weather_advisory,
    compute_route_options,
    geocode_query,
    get_provider_status,
)
from app.services.weather_service import weather_service

router = APIRouter()


class RouteCompareRequest(BaseModel):
    origin_label: str = Field(min_length=1, max_length=160)
    origin_lat: float = Field(ge=-90.0, le=90.0)
    origin_lon: float = Field(ge=-180.0, le=180.0)
    dest_label: str = Field(min_length=1, max_length=160)
    dest_lat: float = Field(ge=-90.0, le=90.0)
    dest_lon: float = Field(ge=-180.0, le=180.0)
    event_id: Optional[str] = None


class JourneyCreateRequest(BaseModel):
    event_id: Optional[str] = None
    origin_label: str = Field(min_length=1, max_length=160)
    destination_label: str = Field(min_length=1, max_length=160)
    mode: str = Field(pattern="^(walk|cycle|drive|transit|metro|cab|auto|train|bus)$")
    departure_at: Optional[datetime] = None
    duration_minutes: int = Field(ge=1, le=1440)
    distance_km: float = Field(ge=0.0, default=0.0)
    estimated_cost_minor: int = Field(ge=0, default=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    data_freshness: str = Field(default="estimated", max_length=32)
    cost_assumptions: Optional[str] = Field(default=None, max_length=500)


class JourneyOut(BaseModel):
    id: str
    user_id: str
    event_id: Optional[str] = None
    origin_label: str
    destination_label: str
    mode: str
    departure_at: datetime
    duration_minutes: int
    distance_km: float
    estimated_cost_minor: int
    currency: str
    data_freshness: str
    cost_assumptions: Optional[str] = None

    model_config = {"from_attributes": True}


@router.get("/providers/status", response_model=ApiResponse[dict])
async def provider_status(current_user: User = Depends(get_current_user)):
    _ = current_user
    return ApiResponse(data=get_provider_status(), request_id=request_id_ctx.get("-"))


@router.get("/locations", response_model=PaginatedResponse[SavedLocationResponse])
async def list_locations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, SavedLocation)
    rows, total = await repo.list_owned(current_user.id, page=page, page_size=page_size)
    return PaginatedResponse(
        data=[SavedLocationResponse.model_validate(r) for r in rows],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/locations", response_model=ApiResponse[SavedLocationResponse], status_code=status.HTTP_201_CREATED)
async def create_location(
    payload: SavedLocationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, SavedLocation)
    loc = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(
        data=SavedLocationResponse.model_validate(loc),
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/locations/{location_id}", response_model=ApiResponse[dict])
async def delete_location(
    location_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, SavedLocation)
    loc = await repo.get_owned(location_id, current_user.id)
    await db.delete(loc)
    await db.commit()
    return ApiResponse(data={"deleted": location_id}, request_id=request_id_ctx.get("-"))


@router.get("/locations/search", response_model=ApiResponse[dict])
async def search_locations(
    q: str = Query(min_length=1, max_length=120),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    saved_rows = (
        await db.execute(
            select(SavedLocation).where(
                SavedLocation.user_id == current_user.id,
                SavedLocation.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    ql = q.strip().lower()
    saved_matches = [
        {
            "id": r.id,
            "label": f"{r.label} — {r.address}",
            "latitude": r.latitude,
            "longitude": r.longitude,
            "data_freshness": "saved",
            "attribution": "User Saved Location",
        }
        for r in saved_rows
        if ql in r.label.lower() or ql in r.address.lower()
    ]
    geo = await geocode_query(q.strip())
    return ApiResponse(
        data={
            "query": q,
            "saved_matches": saved_matches,
            "provider_results": geo["results"],
            "provider_status": geo["provider_status"],
            "provider_note": geo["note"],
        },
        request_id=request_id_ctx.get("-"),
    )


@router.post("/routes/compare", response_model=ApiResponse[dict])
async def compare_routes(
    payload: RouteCompareRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    options = await compute_route_options(
        payload.origin_lat, payload.origin_lon, payload.dest_lat, payload.dest_lon
    )
    weather = await weather_service.get_current_weather(payload.dest_lat, payload.dest_lon)
    weather_adv = build_weather_advisory(
        temperature_c=weather.current.temperature_c,
        precipitation_probability=weather.current.precipitation_probability,
        rain_mm=weather.current.rain_mm,
        wind_speed_kmh=weather.current.wind_speed_kmh,
    )

    # Cross-module: OmniPlan event departure planning
    event_plan = None
    if payload.event_id:
        ev_repo = UserScopedRepository(db, CalendarEvent)
        ev = await ev_repo.get_owned(payload.event_id, current_user.id)
        starts_at = ev.starts_at if ev.starts_at.tzinfo else ev.starts_at.replace(tzinfo=timezone.utc)
        drive_opt = next((o for o in options if o["mode"] == "drive" and o["duration_minutes"]), None)
        transit_mins = drive_opt["duration_minutes"] if drive_opt else 30
        recommended_dep = starts_at - timedelta(minutes=transit_mins + 10)
        event_plan = {
            "event_id": ev.id,
            "event_title": ev.title,
            "starts_at": starts_at.isoformat(),
            "recommended_departure_at": recommended_dep.isoformat(),
            "buffer_minutes": 10,
            "assumed_mode": "drive",
        }

    # Cross-module: OmniFinance remaining budget comparison
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    budget_summary = await FinanceService(db).get_monthly_summary(current_user.id, month)
    drive_cost_minor = next(
        (o["estimated_cost_minor"] for o in options if o["mode"] == "drive" and o["estimated_cost_minor"] is not None),
        0,
    )
    remaining = budget_summary.remaining_budget_minor
    budget_impact = {
        "remaining_budget_minor": remaining,
        "drive_cost_minor": drive_cost_minor,
        "affordable": remaining >= drive_cost_minor,
    }

    # Cross-module: OmniStudio weather-aware outfit recommendation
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
    occasion = "rain" if weather.current.rain_mm > 0.5 else "work"
    recs = generate_outfit_recommendations(wardrobe, occasion=occasion, limit=1)
    outfit_note = (
        {
            "items": [i.name for i in recs[0].items],
            "explanation": recs[0].explanation,
        }
        if recs
        else None
    )

    # OP AI deterministic route explanation
    fastest = min(
        (o for o in options if o["duration_minutes"] is not None),
        key=lambda o: o["duration_minutes"],
        default=None,
    )
    zero_cost = [o["mode"] for o in options if o["status"] == "available" and o["estimated_cost_minor"] == 0]
    ai_lines = []
    if fastest:
        ai_lines.append(
            f"Fastest available option is {fastest['mode']} (~{fastest['duration_minutes']} min, {fastest['distance_km']} km, {fastest['data_freshness']})."
        )
    if zero_cost:
        ai_lines.append(f"Zero-fare active modes: {', '.join(zero_cost)}.")
    if weather_adv["caution_modes"]:
        ai_lines.append(
            f"Weather caution ({weather.current.condition_text}, {weather.current.temperature_c}°C) affects: {', '.join(weather_adv['caution_modes'])}."
        )
    if event_plan:
        ai_lines.append(
            f"For '{event_plan['event_title']}', depart by {event_plan['recommended_departure_at']} (includes 10 min buffer)."
        )

    return ApiResponse(
        data={
            "origin": {"label": payload.origin_label, "lat": payload.origin_lat, "lon": payload.origin_lon},
            "destination": {"label": payload.dest_label, "lat": payload.dest_lat, "lon": payload.dest_lon},
            "routes": options,
            "weather": {
                "temperature_c": weather.current.temperature_c,
                "condition_text": weather.current.condition_text,
                "precipitation_probability": weather.current.precipitation_probability,
                "rain_mm": weather.current.rain_mm,
                "wind_speed_kmh": weather.current.wind_speed_kmh,
                "data_freshness": weather.data_freshness,
                "advisories": weather_adv["advisories"],
                "caution_modes": weather_adv["caution_modes"],
            },
            "event_plan": event_plan,
            "finance_impact": budget_impact,
            "outfit_suggestion": outfit_note,
            "op_ai_explanation": " ".join(ai_lines),
            "attribution": "© OpenStreetMap contributors · Weather by Open-Meteo",
        },
        request_id=request_id_ctx.get("-"),
    )


@router.get("/journeys", response_model=ApiResponse[List[JourneyOut]])
async def list_journeys(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Journey)
            .where(Journey.user_id == current_user.id, Journey.deleted_at.is_(None))
            .order_by(Journey.departure_at.desc())
        )
    ).scalars().all()
    return ApiResponse(
        data=[JourneyOut.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/journeys", response_model=ApiResponse[JourneyOut], status_code=status.HTTP_201_CREATED)
async def create_journey(
    payload: JourneyCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.event_id:
        ev_repo = UserScopedRepository(db, CalendarEvent)
        await ev_repo.get_owned(payload.event_id, current_user.id)

    dep_at = payload.departure_at or datetime.now(timezone.utc)
    j = Journey(
        user_id=current_user.id,
        event_id=payload.event_id,
        origin_label=payload.origin_label,
        destination_label=payload.destination_label,
        mode=payload.mode,
        departure_at=dep_at,
        duration_minutes=payload.duration_minutes,
        distance_km=payload.distance_km,
        estimated_cost_minor=payload.estimated_cost_minor,
        currency=payload.currency.upper(),
        data_freshness=payload.data_freshness,
        cost_assumptions=payload.cost_assumptions,
    )
    db.add(j)
    await db.commit()
    await db.refresh(j)
    return ApiResponse(data=JourneyOut.model_validate(j), request_id=request_id_ctx.get("-"))


@router.delete("/journeys/{journey_id}", response_model=ApiResponse[dict])
async def delete_journey(
    journey_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Journey)
    j = await repo.get_owned(journey_id, current_user.id)
    await db.delete(j)
    await db.commit()
    return ApiResponse(data={"deleted": journey_id}, request_id=request_id_ctx.get("-"))
