from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.finance import FinancialGoal
from app.models.marketplace import WishlistItem
from app.models.outfits import Outfit
from app.models.personalization import UserFeedback
from app.models.planning import CalendarEvent, Task
from app.models.system import Notification, PulsePreference
from app.models.wardrobe import WardrobeItem
from app.services.finance_service import FinanceService
from app.services.weather_service import weather_service

PULSE_CATEGORIES = [
    "morning_briefing",
    "event_preparation",
    "weather_outfit",
    "departure_reminder",
    "budget_alert",
    "recurring_expense",
    "wardrobe_underutilized",
    "laundry_reminder",
    "wishlist_price_change",
    "task_deadline",
    "next_day_prep",
]


def is_in_quiet_hours(
    now_utc: datetime,
    tz_name: str,
    start_hour: int,
    end_hour: int,
) -> tuple[bool, int, str]:
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = ZoneInfo("UTC")
    local_dt = now_utc.astimezone(tz)
    hr = local_dt.hour
    if start_hour == end_hour:
        in_quiet = False
    elif start_hour < end_hour:
        in_quiet = start_hour <= hr < end_hour
    else:
        # Overnight wrap e.g. 22 -> 7
        in_quiet = hr >= start_hour or hr < end_hour
    return in_quiet, hr, local_dt.strftime("%Y-%m-%d")


async def get_or_create_pulse_prefs(user_id: str, db: AsyncSession) -> PulsePreference:
    pref = (
        await db.execute(
            select(PulsePreference).where(
                PulsePreference.user_id == user_id,
                PulsePreference.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if not pref:
        pref = PulsePreference(user_id=user_id)
        db.add(pref)
        await db.commit()
        await db.refresh(pref)
    return pref


async def evaluate_pulse_for_user(
    user_id: str,
    db: AsyncSession,
    now_utc: Optional[datetime] = None,
) -> Dict[str, Any]:
    now = now_utc or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)

    pref = await get_or_create_pulse_prefs(user_id, db)
    if not pref.opt_in_enabled:
        return {"generated": 0, "skipped_reason": "opted_out", "notifications": []}

    in_quiet, local_hour, local_date = is_in_quiet_hours(
        now, pref.timezone_name, pref.quiet_hours_start, pref.quiet_hours_end
    )
    if in_quiet:
        return {
            "generated": 0,
            "skipped_reason": "quiet_hours",
            "local_hour": local_hour,
            "notifications": [],
        }

    disabled = set(pref.disabled_categories_json or [])

    # Existing dedupe keys & today's count
    existing_rows = (
        await db.execute(
            select(Notification).where(
                Notification.user_id == user_id,
                Notification.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    existing_keys = {r.dedupe_key for r in existing_rows if r.dedupe_key}
    today_count = sum(
        1 for r in existing_rows
        if r.dedupe_key and f":{local_date}:" in r.dedupe_key
    )
    remaining_quota = max(0, pref.max_daily_notifications - today_count)
    if remaining_quota == 0:
        return {"generated": 0, "skipped_reason": "frequency_limit_reached", "notifications": []}

    candidates: List[Dict[str, str]] = []

    # 1. Budget threshold alert (>= 80% spent)
    month = now.strftime("%Y-%m")
    fin = await FinanceService(db).get_monthly_summary(user_id, month)
    if fin.total_budget_minor > 0:
        pct = round((fin.total_spent_minor / fin.total_budget_minor) * 100)
        if pct >= 80:
            candidates.append(
                {
                    "category": "budget_alert",
                    "priority": "high",
                    "dedupe_key": f"budget_alert:{local_date}:{month}",
                    "data_freshness": "live",
                    "title": f"Budget Alert: {pct}% of {month} budget used",
                    "body": f"Spent ₹{fin.total_spent_minor // 100} of ₹{fin.total_budget_minor // 100}. Remaining: ₹{fin.remaining_budget_minor // 100}.",
                }
            )

    # 2. Recurring expenses
    if fin.subscription_total_minor > 0:
        candidates.append(
            {
                "category": "recurring_expense",
                "priority": "low",
                "dedupe_key": f"recurring_expense:{local_date}:{month}",
                "data_freshness": "live",
                "title": "Active Recurring Expenses & Subscriptions",
                "body": f"Tracked recurring total for {month}: ₹{fin.subscription_total_minor // 100}.",
            }
        )

    # 3. Upcoming events (preparation + departure)
    upcoming_events = (
        await db.execute(
            select(CalendarEvent).where(
                CalendarEvent.user_id == user_id,
                CalendarEvent.deleted_at.is_(None),
                CalendarEvent.starts_at >= now,
                CalendarEvent.starts_at <= now + timedelta(hours=48),
            )
        )
    ).scalars().all()
    for ev in upcoming_events:
        if ev.readiness_score < 80:
            candidates.append(
                {
                    "category": "event_preparation",
                    "priority": "high",
                    "dedupe_key": f"event_preparation:{local_date}:{ev.id}",
                    "data_freshness": "scheduled",
                    "title": f"Prepare for {ev.title}",
                    "body": f"Readiness is {ev.readiness_score}%. Review outfit, route, and checklist in OmniPlan.",
                }
            )
        starts_aware = ev.starts_at if ev.starts_at.tzinfo else ev.starts_at.replace(tzinfo=timezone.utc)
        if starts_aware <= now + timedelta(hours=3):
            candidates.append(
                {
                    "category": "departure_reminder",
                    "priority": "high",
                    "dedupe_key": f"departure_reminder:{local_date}:{ev.id}",
                    "data_freshness": "scheduled",
                    "title": f"Upcoming Departure: {ev.title}",
                    "body": f"Starts at {starts_aware.isoformat()}. Check OmniTransit for live/estimated travel time.",
                }
            )

    # 4. Task deadlines within 24h
    due_tasks = (
        await db.execute(
            select(Task).where(
                Task.user_id == user_id,
                Task.deleted_at.is_(None),
                Task.status != "done",
                Task.due_at.is_not(None),
                Task.due_at <= now + timedelta(hours=24),
            )
        )
    ).scalars().all()
    if due_tasks:
        candidates.append(
            {
                "category": "task_deadline",
                "priority": "medium",
                "dedupe_key": f"task_deadline:{local_date}:{len(due_tasks)}",
                "data_freshness": "live",
                "title": f"{len(due_tasks)} task(s) due within 24 hours",
                "body": f"Next due: {due_tasks[0].title}.",
            }
        )

    # 5. Wardrobe underutilized & laundry reminders
    wardrobe = (
        await db.execute(
            select(WardrobeItem).where(
                WardrobeItem.user_id == user_id,
                WardrobeItem.deleted_at.is_(None),
                WardrobeItem.archived_at.is_(None),
            )
        )
    ).scalars().all()
    unworn = [w for w in wardrobe if w.wear_count == 0]
    if len(unworn) >= 2:
        candidates.append(
            {
                "category": "wardrobe_underutilized",
                "priority": "low",
                "dedupe_key": f"wardrobe_underutilized:{local_date}:count",
                "data_freshness": "live",
                "title": f"{len(unworn)} unworn garments in OmniCloset",
                "body": f"Consider styling {unworn[0].name} in OmniStudio to improve cost-per-wear.",
            }
        )
    in_laundry = [w for w in wardrobe if w.availability_status == "in_laundry"]
    if in_laundry:
        candidates.append(
            {
                "category": "laundry_reminder",
                "priority": "low",
                "dedupe_key": f"laundry_reminder:{local_date}:{len(in_laundry)}",
                "data_freshness": "live",
                "title": f"{len(in_laundry)} garment(s) currently in laundry",
                "body": f"Items excluded from outfit recommendations: {', '.join(w.name for w in in_laundry[:3])}.",
            }
        )

    # 6. Verified wishlist price drops (current < target)
    wish_drops = (
        await db.execute(
            select(WishlistItem).where(
                WishlistItem.user_id == user_id,
                WishlistItem.deleted_at.is_(None),
                WishlistItem.target_price_minor.is_not(None),
            )
        )
    ).scalars().all()
    for w in wish_drops:
        if w.target_price_minor and w.current_price_minor <= w.target_price_minor:
            candidates.append(
                {
                    "category": "wishlist_price_change",
                    "priority": "medium",
                    "dedupe_key": f"wishlist_price_change:{local_date}:{w.id}",
                    "data_freshness": "live",
                    "title": f"Wishlist Target Met: {w.title}",
                    "body": f"Current price ₹{w.current_price_minor // 100} is at or below target ₹{w.target_price_minor // 100}.",
                }
            )

    # 7. Weather outfit suggestion (honest data_freshness)
    w_resp = await weather_service.get_current_weather(12.9716, 77.5946)
    if w_resp.current.rain_mm > 0.5 or w_resp.current.precipitation_probability >= 50:
        candidates.append(
            {
                "category": "weather_outfit",
                "priority": "medium",
                "dedupe_key": f"weather_outfit:{local_date}:rain",
                "data_freshness": w_resp.data_freshness,
                "title": f"Weather Outfit Advisory ({w_resp.current.condition_text})",
                "body": f"Temp {w_resp.current.temperature_c}°C, precip {w_resp.current.precipitation_probability}%. Prefer water-resistant outerwear.",
            }
        )

    # 8. Morning briefing / Next-day prep
    if local_hour < 11 and (upcoming_events or due_tasks):
        candidates.append(
            {
                "category": "morning_briefing",
                "priority": "medium",
                "dedupe_key": f"morning_briefing:{local_date}",
                "data_freshness": "scheduled",
                "title": "Morning Preparation Briefing",
                "body": f"Today: {len(upcoming_events)} upcoming event(s), {len(due_tasks)} task(s) due soon.",
            }
        )
    elif local_hour >= 18 and upcoming_events:
        candidates.append(
            {
                "category": "next_day_prep",
                "priority": "low",
                "dedupe_key": f"next_day_prep:{local_date}",
                "data_freshness": "scheduled",
                "title": "Next-Day Preparation Summary",
                "body": f"You have {len(upcoming_events)} event(s) in the next 48 hours. Review outfits & travel.",
            }
        )

    created: List[Notification] = []
    for c in candidates:
        if len(created) >= remaining_quota:
            break
        if c["category"] in disabled:
            continue
        if c["dedupe_key"] in existing_keys:
            continue
        notif = Notification(
            user_id=user_id,
            channel="push" if pref.push_opt_in else "in_app",
            category=c["category"],
            priority=c["priority"],
            dedupe_key=c["dedupe_key"],
            data_freshness=c["data_freshness"],
            title=c["title"][:160],
            body=c["body"],
        )
        db.add(notif)
        existing_keys.add(c["dedupe_key"])
        created.append(notif)

    await db.commit()
    for n in created:
        await db.refresh(n)

    return {
        "generated": len(created),
        "skipped_reason": None,
        "local_hour": local_hour,
        "notifications": [
            {
                "id": n.id,
                "category": n.category,
                "priority": n.priority,
                "data_freshness": n.data_freshness,
                "title": n.title,
                "body": n.body,
            }
            for n in created
        ],
    }


async def compute_omni_insights(user_id: str, db: AsyncSession) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    month = now.strftime("%Y-%m")

    wardrobe = (
        await db.execute(
            select(WardrobeItem).where(
                WardrobeItem.user_id == user_id,
                WardrobeItem.deleted_at.is_(None),
                WardrobeItem.archived_at.is_(None),
            )
        )
    ).scalars().all()
    total_garments = len(wardrobe)
    worn_garments = sum(1 for w in wardrobe if w.wear_count > 0)
    cpw_values = [
        w.purchase_price_minor / w.wear_count
        for w in wardrobe
        if w.purchase_price_minor and w.purchase_price_minor > 0 and w.wear_count > 0
    ]
    avg_cpw_minor = int(round(sum(cpw_values) / len(cpw_values))) if cpw_values else 0

    outfits_cnt = (
        await db.execute(
            select(func.count(Outfit.id)).where(
                Outfit.user_id == user_id, Outfit.deleted_at.is_(None)
            )
        )
    ).scalar_one()
    wear_events_cnt = sum(w.wear_count for w in wardrobe)

    fin = await FinanceService(db).get_monthly_summary(user_id, month)
    budget_util_pct = (
        round((fin.total_spent_minor / fin.total_budget_minor) * 100, 1)
        if fin.total_budget_minor > 0
        else 0.0
    )

    goals = (
        await db.execute(
            select(FinancialGoal).where(
                FinancialGoal.user_id == user_id, FinancialGoal.deleted_at.is_(None)
            )
        )
    ).scalars().all()
    goal_progress_pct = (
        round(
            sum(min(100.0, (g.current_minor / g.target_minor) * 100) for g in goals if g.target_minor > 0)
            / max(1, len(goals)),
            1,
        )
        if goals
        else 0.0
    )

    tasks = (
        await db.execute(
            select(Task).where(Task.user_id == user_id, Task.deleted_at.is_(None))
        )
    ).scalars().all()
    done_tasks = sum(1 for t in tasks if t.status == "done")
    task_completion_pct = round((done_tasks / len(tasks)) * 100, 1) if tasks else 0.0

    events = (
        await db.execute(
            select(CalendarEvent).where(
                CalendarEvent.user_id == user_id, CalendarEvent.deleted_at.is_(None)
            )
        )
    ).scalars().all()
    avg_readiness = (
        round(sum(e.readiness_score for e in events) / len(events), 1)
        if events
        else 0.0
    )

    fb = (
        await db.execute(
            select(UserFeedback).where(
                UserFeedback.user_id == user_id,
                UserFeedback.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    liked_fb = sum(1 for f in fb if f.signal in ("liked", "accepted"))
    disliked_fb = sum(1 for f in fb if f.signal in ("rejected", "dismissed"))

    # Non-causal descriptive observations only when sufficient data exists
    observations: List[str] = []
    if total_garments >= 3:
        observations.append(
            f"Observed: {worn_garments}/{total_garments} active garments have logged wears."
        )
    if fin.total_budget_minor > 0:
        observations.append(
            f"Observed: {budget_util_pct}% of {month} monthly budget utilized across {len(fin.by_category_minor)} category(ies)."
        )
    if tasks:
        observations.append(
            f"Observed: {done_tasks}/{len(tasks)} tasks completed ({task_completion_pct}%)."
        )

    return {
        "period_month": month,
        "wardrobe_usage": {
            "total_garments": total_garments,
            "worn_garments": worn_garments,
            "utilization_pct": round((worn_garments / total_garments) * 100, 1) if total_garments else 0.0,
            "definition": "Percentage of active (non-archived) garments with wear_count > 0.",
        },
        "outfit_frequency": {
            "saved_outfits": outfits_cnt,
            "logged_wear_events": wear_events_cnt,
            "definition": "Total saved outfits and logged wear events in OmniStudio.",
        },
        "garment_cost_per_wear": {
            "average_cpw_minor": avg_cpw_minor,
            "items_measured": len(cpw_values),
            "definition": "Mean (purchase_price_minor / wear_count) across garments with price > 0 and wears > 0.",
        },
        "budget_utilization": {
            "total_budget_minor": fin.total_budget_minor,
            "total_spent_minor": fin.total_spent_minor,
            "utilization_pct": budget_util_pct,
            "by_category_minor": fin.by_category_minor,
            "definition": "total_spent_minor / total_budget_minor for the current UTC month.",
        },
        "goal_progress": {
            "goals_count": len(goals),
            "average_progress_pct": goal_progress_pct,
            "definition": "Mean completion percentage across active OmniFinance savings goals.",
        },
        "task_completion": {
            "total_tasks": len(tasks),
            "completed_tasks": done_tasks,
            "completion_rate_pct": task_completion_pct,
            "definition": "Tasks with status == 'done' divided by total active tasks.",
        },
        "event_preparation": {
            "total_events": len(events),
            "average_readiness_pct": avg_readiness,
            "definition": "Mean OmniPlan event preparation readiness_score across scheduled events.",
        },
        "recommendation_feedback": {
            "total_feedback": len(fb),
            "liked": liked_fb,
            "disliked": disliked_fb,
            "definition": "Counts of explicit user positive and negative recommendation ratings.",
        },
        "cross_module_observations": observations,
    }
