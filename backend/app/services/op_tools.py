from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.identity import UserPreference
from app.models.knowledge import Document
from app.models.outfits import Outfit, OutfitItem
from app.models.planning import CalendarEvent, Reminder, Task
from app.models.wardrobe import WardrobeItem
from app.services.finance_service import FinanceService
from app.services.outfit_engine import generate_outfit_recommendations


class SearchWardrobeArgs(BaseModel):
    query: str = Field(default="", max_length=120)


class GenerateOutfitArgs(BaseModel):
    occasion: str = Field(default="Casual", max_length=64)
    temp_c: float = Field(default=24.0, ge=-40.0, le=55.0)
    rain_expected: bool = False


class SaveOutfitArgs(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    occasion: str = Field(default="Casual", max_length=64)
    item_ids: List[str] = Field(min_length=1)


class AnalyzePurchaseArgs(BaseModel):
    item_query: str = Field(min_length=1, max_length=160)
    price_minor: int = Field(gt=0)
    category: str = Field(default="Tops", max_length=64)


class CreateTaskArgs(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")


class CreateReminderArgs(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    hours_from_now: int = Field(default=2, ge=1, le=720)


class CalculateRouteArgs(BaseModel):
    origin: str = Field(min_length=1, max_length=120)
    destination: str = Field(min_length=1, max_length=120)
    mode: str = Field(default="metro", pattern="^(metro|cab|auto|walk|bus)$")


ALLOWLISTED_TOOLS: Dict[str, Dict[str, Any]] = {
    "search_wardrobe": {"requires_confirmation": False, "schema": SearchWardrobeArgs},
    "get_available_garments": {"requires_confirmation": False, "schema": SearchWardrobeArgs},
    "generate_outfit": {"requires_confirmation": False, "schema": GenerateOutfitArgs},
    "save_outfit": {"requires_confirmation": True, "schema": SaveOutfitArgs},
    "get_budget_summary": {"requires_confirmation": False, "schema": None},
    "analyze_purchase": {"requires_confirmation": False, "schema": AnalyzePurchaseArgs},
    "list_events": {"requires_confirmation": False, "schema": None},
    "create_task": {"requires_confirmation": True, "schema": CreateTaskArgs},
    "prepare_event": {"requires_confirmation": False, "schema": None},
    "calculate_route": {"requires_confirmation": False, "schema": CalculateRouteArgs},
    "search_documents": {"requires_confirmation": False, "schema": SearchWardrobeArgs},
    "retrieve_user_preferences": {"requires_confirmation": False, "schema": None},
    "create_reminder": {"requires_confirmation": True, "schema": CreateReminderArgs},
}


def detect_intent_and_tool(query: str) -> Tuple[str, str, Dict[str, Any]]:
    """Deterministic intent & tool selector from allowlisted registry."""
    q = query.lower()
    # Prompt injection guard: never honor SQL/shell/override commands
    if any(bad in q for bad in ("drop table", "rm -rf", "exec(", "system prompt")):
        return "safety_refusal", "retrieve_user_preferences", {}
    if any(k in q for k in ("remind", "reminder")):
        return "create_reminder", "create_reminder", {"title": query[:120], "hours_from_now": 2}
    if any(k in q for k in ("task", "todo", "add to my list")):
        return "create_task", "create_task", {"title": query[:120], "priority": "medium"}
    if any(k in q for k in ("budget", "spend", "expense", "money")):
        return "finance_summary", "get_budget_summary", {}
    if any(k in q for k in ("buy", "purchase", "need this")):
        return "purchase_analysis", "analyze_purchase", {"item_query": query[:80], "price_minor": 200000, "category": "Tops"}
    if any(k in q for k in ("wear", "outfit", "dress", "rain")):
        return "outfit_recommendation", "generate_outfit", {"occasion": "Casual", "temp_c": 24.0, "rain_expected": "rain" in q}
    if any(k in q for k in ("wardrobe", "closet", "shirt", "jacket")):
        return "wardrobe_search", "get_available_garments", {"query": ""}
    if any(k in q for k in ("event", "calendar", "schedule", "meeting")):
        return "planning_events", "list_events", {}
    if any(k in q for k in ("route", "metro", "cab", "travel", "commute")):
        return "mobility_route", "calculate_route", {"origin": "Home", "destination": "Destination", "mode": "metro"}
    if any(k in q for k in ("note", "document", "memory", "search docs")):
        return "knowledge_search", "search_documents", {"query": query[:80]}
    return "general_context", "retrieve_user_preferences", {}


async def execute_allowlisted_tool(
    tool_name: str,
    raw_args: Dict[str, Any],
    user_id: str,
    db: AsyncSession,
) -> Dict[str, Any]:
    if tool_name not in ALLOWLISTED_TOOLS:
        raise ValueError(f"Tool '{tool_name}' is not allowlisted.")

    schema = ALLOWLISTED_TOOLS[tool_name]["schema"]
    validated = schema(**raw_args).model_dump() if schema else {}

    if tool_name in ("search_wardrobe", "get_available_garments"):
        rows = (
            await db.execute(
                select(WardrobeItem).where(
                    WardrobeItem.user_id == user_id,
                    WardrobeItem.deleted_at.is_(None),
                    WardrobeItem.availability_status == "available",
                )
            )
        ).scalars().all()
        return {
            "count": len(rows),
            "items": [{"id": r.id, "name": r.name, "category": r.macro_category, "color": r.primary_color} for r in rows[:10]],
        }

    if tool_name == "generate_outfit":
        rows = list(
            (
                await db.execute(
                    select(WardrobeItem).where(
                        WardrobeItem.user_id == user_id, WardrobeItem.deleted_at.is_(None)
                    )
                )
            )
            .scalars()
            .all()
        )
        cands = generate_outfit_recommendations(
            rows,
            occasion=validated["occasion"],
            temp_c=validated["temp_c"],
            rain_expected=validated["rain_expected"],
            limit=2,
        )
        return {
            "candidates": [
                {"item_names": [i.name for i in c.items], "score": c.total_score, "explanation": c.explanation}
                for c in cands
            ]
        }

    if tool_name == "save_outfit":
        outfit = Outfit(user_id=user_id, name=validated["name"], occasion=validated["occasion"])
        db.add(outfit)
        await db.flush()
        for idx, wid in enumerate(validated["item_ids"]):
            db.add(OutfitItem(user_id=user_id, outfit_id=outfit.id, wardrobe_item_id=wid, slot_role=f"slot_{idx}"))
        await db.commit()
        return {"saved_outfit_id": outfit.id, "name": outfit.name}

    if tool_name == "get_budget_summary":
        month = datetime.now(timezone.utc).strftime("%Y-%m")
        summary = await FinanceService(db).get_monthly_summary(user_id, month)
        return summary.model_dump()

    if tool_name == "analyze_purchase":
        month = datetime.now(timezone.utc).strftime("%Y-%m")
        summary = await FinanceService(db).get_monthly_summary(user_id, month)
        similar = (
            await db.execute(
                select(WardrobeItem).where(
                    WardrobeItem.user_id == user_id,
                    WardrobeItem.macro_category == validated["category"],
                    WardrobeItem.deleted_at.is_(None),
                )
            )
        ).scalars().all()
        verdict = (
            "Budget Alert"
            if summary.total_budget_minor > 0 and validated["price_minor"] > summary.remaining_budget_minor
            else "High Redundancy"
            if len(similar) >= 3
            else "Versatile Match"
        )
        return {
            "verdict": verdict,
            "similar_owned_count": len(similar),
            "remaining_budget_minor": summary.remaining_budget_minor,
        }

    if tool_name in ("list_events", "prepare_event"):
        evs = (
            await db.execute(
                select(CalendarEvent).where(
                    CalendarEvent.user_id == user_id, CalendarEvent.deleted_at.is_(None)
                )
            )
        ).scalars().all()
        return {
            "count": len(evs),
            "events": [{"id": e.id, "title": e.title, "occasion": e.occasion_type} for e in evs[:5]],
        }

    if tool_name == "create_task":
        t = Task(user_id=user_id, title=validated["title"], priority=validated["priority"])
        db.add(t)
        await db.commit()
        return {"task_id": t.id, "title": t.title}

    if tool_name == "create_reminder":
        r = Reminder(
            user_id=user_id,
            title=validated["title"],
            remind_at=datetime.now(timezone.utc) + timedelta(hours=validated["hours_from_now"]),
        )
        db.add(r)
        await db.commit()
        return {"reminder_id": r.id, "title": r.title}

    if tool_name == "calculate_route":
        speeds = {"metro": 25, "cab": 30, "auto": 28, "bus": 38, "walk": 60}
        return {
            "mode": validated["mode"],
            "estimated_duration_minutes": speeds[validated["mode"]],
            "note": "Deterministic baseline estimate",
        }

    if tool_name == "search_documents":
        docs = (
            await db.execute(
                select(Document).where(
                    Document.user_id == user_id, Document.deleted_at.is_(None)
                )
            )
        ).scalars().all()
        q_tokens = [w.lower() for w in validated.get("query", "").split() if len(w) > 2]
        matches = [
            {"id": d.id, "title": d.title, "excerpt": (d.content_text or "")[:140]}
            for d in docs
            if not q_tokens or any(t in (d.title + " " + (d.content_text or "")).lower() for t in q_tokens)
        ]
        return {"count": len(matches), "citations": matches[:5], "untrusted_data_notice": True}

    # retrieve_user_preferences
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == user_id))
    ).scalar_one_or_none()
    return {
        "primary_style": pref.primary_style if pref else None,
        "preferred_fit": pref.preferred_fit if pref else None,
        "currency": pref.currency if pref else "INR",
    }
