import asyncio
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Awaitable, Callable, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AppError, NotFoundError
from app.models.identity import User
from app.models.intelligence import AIToolExecution
from app.models.knowledge import Document
from app.models.planning import CalendarEvent, Reminder, Task
from app.models.wardrobe import WardrobeItem
from app.schemas.omnilink import (
    CanvasAction,
    OmniCanvasBlock,
    OmniCanvasWorkspace,
    OmniLinkRunRequest,
    OmniLinkRunResponse,
    WorkflowNodeResult,
    WorkflowNodeSpec,
    WorkflowType,
)
from app.services.finance_service import FinanceService
from app.services.marketplace_service import evaluate_purchase_intelligence
from app.services.outfit_engine import generate_outfit_recommendations
from app.services.transit_service import build_weather_advisory, compute_route_options
from app.services.weather_service import weather_service

# In-memory idempotency & cancellation stores scoped by user_id
_IDEMPOTENCY_CACHE: Dict[str, OmniLinkRunResponse] = {}
_CANCELLED_WORKFLOWS: set[str] = set()


def decompose_intent(req: OmniLinkRunRequest) -> WorkflowType:
    if req.workflow_type:
        return req.workflow_type
    q = req.query.lower()
    if any(k in q for k in ("buy", "purchase", "worth", "afford", "shop")):
        return "purchase_analysis"
    if any(k in q for k in ("daily", "today", "briefing", "morning")):
        return "daily_preparation"
    return "event_preparation"


def _build_dag(workflow_type: WorkflowType) -> List[WorkflowNodeSpec]:
    if workflow_type == "event_preparation":
        return [
            WorkflowNodeSpec(node_id="retrieve_event", module="OmniPlan", tool_name="get_event"),
            WorkflowNodeSpec(node_id="retrieve_garments", module="OmniCloset", tool_name="list_available_garments", depends_on=["retrieve_event"]),
            WorkflowNodeSpec(node_id="retrieve_weather", module="OmniTransit", tool_name="get_weather", depends_on=["retrieve_event"]),
            WorkflowNodeSpec(node_id="calculate_route", module="OmniTransit", tool_name="compute_route", depends_on=["retrieve_event"]),
            WorkflowNodeSpec(node_id="find_documents", module="OmniMemory", tool_name="search_documents", depends_on=["retrieve_event"]),
            WorkflowNodeSpec(node_id="check_budget", module="OmniFinance", tool_name="get_monthly_summary", depends_on=["retrieve_event"]),
            WorkflowNodeSpec(node_id="generate_outfit", module="OmniStudio", tool_name="generate_outfit", depends_on=["retrieve_garments", "retrieve_weather"]),
            WorkflowNodeSpec(node_id="compose_checklist", module="OmniPlan", tool_name="compose_checklist", depends_on=["retrieve_event", "find_documents"]),
            WorkflowNodeSpec(node_id="offer_reminder", module="OmniPlan", tool_name="create_reminder", depends_on=["calculate_route", "compose_checklist"], requires_confirmation=True),
        ]
    if workflow_type == "purchase_analysis":
        return [
            WorkflowNodeSpec(node_id="retrieve_product", module="OmniMarket", tool_name="resolve_product"),
            WorkflowNodeSpec(node_id="compare_wardrobe", module="OmniCloset", tool_name="list_available_garments", depends_on=["retrieve_product"]),
            WorkflowNodeSpec(node_id="check_budget", module="OmniFinance", tool_name="get_monthly_summary", depends_on=["retrieve_product"]),
            WorkflowNodeSpec(node_id="evaluate_purchase", module="OmniMarket", tool_name="analyze_purchase", depends_on=["retrieve_product", "compare_wardrobe", "check_budget"]),
            WorkflowNodeSpec(node_id="offer_wishlist", module="OmniMarket", tool_name="save_wishlist", depends_on=["evaluate_purchase"], requires_confirmation=True),
        ]
    # daily_preparation
    return [
        WorkflowNodeSpec(node_id="retrieve_schedule", module="OmniPlan", tool_name="list_events"),
        WorkflowNodeSpec(node_id="retrieve_weather", module="OmniTransit", tool_name="get_weather"),
        WorkflowNodeSpec(node_id="retrieve_garments", module="OmniCloset", tool_name="list_available_garments"),
        WorkflowNodeSpec(node_id="retrieve_tasks", module="OmniPlan", tool_name="list_tasks"),
        WorkflowNodeSpec(node_id="check_budget_alerts", module="OmniFinance", tool_name="get_monthly_summary"),
        WorkflowNodeSpec(node_id="generate_outfit", module="OmniStudio", tool_name="generate_outfit", depends_on=["retrieve_garments", "retrieve_weather"]),
        WorkflowNodeSpec(node_id="compose_briefing", module="OP AI", tool_name="synthesize_briefing", depends_on=["retrieve_schedule", "generate_outfit", "retrieve_tasks", "check_budget_alerts"]),
    ]


async def _run_with_retry_timeout(
    fn: Callable[[], Awaitable[Dict[str, Any]]],
    timeout_s: float,
    retries: int,
) -> Dict[str, Any]:
    last_err: Optional[Exception] = None
    for _ in range(retries + 1):
        try:
            return await asyncio.wait_for(fn(), timeout=timeout_s)
        except Exception as exc:
            last_err = exc
    raise last_err or RuntimeError("Node execution failed")


async def run_omnilink_workflow(
    req: OmniLinkRunRequest,
    user: User,
    db: AsyncSession,
) -> OmniLinkRunResponse:
    if req.idempotency_key:
        cache_key = f"{user.id}:{req.idempotency_key}"
        if cache_key in _IDEMPOTENCY_CACHE:
            cached = _IDEMPOTENCY_CACHE[cache_key].model_copy(deep=True)
            cached.idempotent_replay = True
            return cached

    workflow_id = str(uuid.uuid4())
    workflow_type = decompose_intent(req)
    specs = _build_dag(workflow_type)

    # Shared context across sequential & parallel stages
    ctx: Dict[str, Any] = {}
    results: Dict[str, WorkflowNodeResult] = {}
    pending_confirmations: List[Dict[str, Any]] = []

    async def execute_node(spec: WorkflowNodeSpec) -> WorkflowNodeResult:
        t0 = time.perf_counter()
        if workflow_id in _CANCELLED_WORKFLOWS:
            return WorkflowNodeResult(
                node_id=spec.node_id, module=spec.module, tool_name=spec.tool_name,
                depends_on=spec.depends_on, status="cancelled",
            )

        # Fail-closed dependency check: if a required dependency failed/cancelled, skip unless partial-safe
        failed_deps = [d for d in spec.depends_on if results.get(d) and results[d].status in ("failed", "cancelled")]
        if failed_deps and spec.node_id in ("evaluate_purchase", "offer_reminder", "offer_wishlist"):
            return WorkflowNodeResult(
                node_id=spec.node_id, module=spec.module, tool_name=spec.tool_name,
                depends_on=spec.depends_on, status="skipped",
                error=f"Skipped due to failed dependency: {', '.join(failed_deps)}",
            )

        if req.fail_node == spec.node_id and settings.ENV in ("development", "test"):
            return WorkflowNodeResult(
                node_id=spec.node_id, module=spec.module, tool_name=spec.tool_name,
                depends_on=spec.depends_on, status="failed",
                duration_ms=int((time.perf_counter() - t0) * 1000),
                error=f"Simulated node failure for {spec.node_id}",
            )

        # Write-gated confirmation node: record AIToolExecution as pending_confirmation
        if spec.requires_confirmation:
            args = (
                {"title": f"Depart for {ctx.get('event_title', 'Event')}", "hours_from_now": 2}
                if spec.tool_name == "create_reminder"
                else {"item_query": req.item_query or "Selected Item", "price_minor": req.price_minor or 250000}
            )
            exec_row = AIToolExecution(
                user_id=user.id,
                tool_name=spec.tool_name,
                status="pending_confirmation",
                arguments_json=args,
                result_json={"workflow_id": workflow_id},
            )
            db.add(exec_row)
            await db.flush()
            pending_confirmations.append(
                {
                    "execution_id": exec_row.id,
                    "tool_name": spec.tool_name,
                    "module": spec.module,
                    "arguments": args,
                }
            )
            return WorkflowNodeResult(
                node_id=spec.node_id, module=spec.module, tool_name=spec.tool_name,
                depends_on=spec.depends_on, status="pending_confirmation",
                duration_ms=int((time.perf_counter() - t0) * 1000),
                data={"execution_id": exec_row.id, "arguments": args},
            )

        async def _op() -> Dict[str, Any]:
            if spec.node_id == "retrieve_event":
                stmt = select(CalendarEvent).where(CalendarEvent.user_id == user.id, CalendarEvent.deleted_at.is_(None))
                if req.event_id:
                    stmt = stmt.where(CalendarEvent.id == req.event_id)
                ev = (await db.execute(stmt.order_by(CalendarEvent.starts_at.asc()))).scalars().first()
                if not ev:
                    if req.event_id:
                        raise NotFoundError("CalendarEvent")
                    return {"event_id": None, "title": req.query or "Upcoming Event", "occasion_type": "work", "starts_at": datetime.now(timezone.utc).isoformat()}
                ctx["event_id"] = ev.id
                ctx["event_title"] = ev.title
                ctx["occasion"] = ev.dress_code or ev.occasion_type or "work"
                return {"event_id": ev.id, "title": ev.title, "location": ev.location, "starts_at": ev.starts_at.isoformat(), "occasion_type": ev.occasion_type}

            if spec.node_id in ("retrieve_garments", "compare_wardrobe"):
                items = list((await db.execute(select(WardrobeItem).where(WardrobeItem.user_id == user.id, WardrobeItem.deleted_at.is_(None)))).scalars().all())
                ctx["wardrobe"] = items
                return {"count": len(items), "items": [{"id": i.id, "name": i.name, "category": i.macro_category, "color": i.primary_color} for i in items[:8]]}

            if spec.node_id == "retrieve_weather":
                w = await weather_service.get_current_weather(12.9716, 77.5946)
                adv = build_weather_advisory(w.current.temperature_c, w.current.precipitation_probability, w.current.rain_mm, w.current.wind_speed_kmh)
                ctx["rain_expected"] = w.current.rain_mm > 0.5
                return {"temperature_c": w.current.temperature_c, "condition": w.current.condition_text, "data_freshness": w.data_freshness, "advisories": adv["advisories"]}

            if spec.node_id == "calculate_route":
                routes = await compute_route_options(12.9716, 77.5946, 12.9784, 77.6408)
                return {"routes": routes}

            if spec.node_id == "find_documents":
                docs = (await db.execute(select(Document).where(Document.user_id == user.id, Document.deleted_at.is_(None)))).scalars().all()
                return {"count": len(docs), "documents": [{"id": d.id, "title": d.title, "summary": d.summary} for d in docs[:5]]}

            if spec.node_id in ("check_budget", "check_budget_alerts"):
                month = datetime.now(timezone.utc).strftime("%Y-%m")
                summary = await FinanceService(db).get_monthly_summary(user.id, month)
                ctx["remaining_budget_minor"] = summary.remaining_budget_minor
                return {"period_month": month, "remaining_budget_minor": summary.remaining_budget_minor, "total_spent_minor": summary.total_spent_minor, "alerts": summary.alerts}

            if spec.node_id == "generate_outfit":
                wardrobe = ctx.get("wardrobe", [])
                occ = "rain" if ctx.get("rain_expected") else ctx.get("occasion", "work")
                recs = generate_outfit_recommendations(wardrobe, occasion=occ, limit=2)
                return {"candidates": [{"items": [i.name for i in r.items], "explanation": r.explanation, "score": r.total_score} for r in recs]}

            if spec.node_id == "compose_checklist":
                title = ctx.get("event_title", "Event")
                return {"items": [f"Confirm outfit for {title}", "Review weather & route window", "Verify supporting OmniMemory documents"]}

            if spec.node_id == "retrieve_product":
                return {"item_query": req.item_query or req.query or "Structured Blazer", "price_minor": req.price_minor or 350000, "category": req.category}

            if spec.node_id == "evaluate_purchase":
                prod = results["retrieve_product"].data or {}
                month = datetime.now(timezone.utc).strftime("%Y-%m")
                analysis = await evaluate_purchase_intelligence(
                    user_id=user.id,
                    item_query=prod.get("item_query", "Item"),
                    price_minor=prod.get("price_minor", 350000),
                    category=prod.get("category", "Outerwear"),
                    color="",
                    expected_wears=30,
                    period_month=month,
                    db=db,
                )
                return analysis

            if spec.node_id == "retrieve_schedule":
                evs = (await db.execute(select(CalendarEvent).where(CalendarEvent.user_id == user.id, CalendarEvent.deleted_at.is_(None)).order_by(CalendarEvent.starts_at.asc()))).scalars().all()
                return {"events": [{"id": e.id, "title": e.title, "starts_at": e.starts_at.isoformat()} for e in evs[:5]]}

            if spec.node_id == "retrieve_tasks":
                tasks = (await db.execute(select(Task).where(Task.user_id == user.id, Task.deleted_at.is_(None)))).scalars().all()
                return {"tasks": [{"id": t.id, "title": t.title, "status": t.status, "priority": t.priority} for t in tasks[:6]]}

            if spec.node_id == "compose_briefing":
                ev_count = len((results.get("retrieve_schedule") and results["retrieve_schedule"].data or {}).get("events", []))
                task_count = len((results.get("retrieve_tasks") and results["retrieve_tasks"].data or {}).get("tasks", []))
                return {"briefing": f"Daily briefing ready: {ev_count} upcoming event(s), {task_count} task(s) tracked."}

            return {}

        try:
            data = await _run_with_retry_timeout(_op, spec.timeout_s, spec.retries)
            return WorkflowNodeResult(
                node_id=spec.node_id, module=spec.module, tool_name=spec.tool_name,
                depends_on=spec.depends_on, status="completed",
                duration_ms=int((time.perf_counter() - t0) * 1000), data=data,
            )
        except Exception as exc:
            return WorkflowNodeResult(
                node_id=spec.node_id, module=spec.module, tool_name=spec.tool_name,
                depends_on=spec.depends_on, status="failed",
                duration_ms=int((time.perf_counter() - t0) * 1000), error=str(exc),
            )

    # Topological wave execution: run independent ready nodes in parallel
    remaining_specs = list(specs)
    while remaining_specs:
        ready = [
            s for s in remaining_specs
            if all(dep in results for dep in s.depends_on)
        ]
        if not ready:
            break
        wave_outcomes = await asyncio.gather(*(execute_node(s) for s in ready))
        for res in wave_outcomes:
            results[res.node_id] = res
        ready_ids = {s.node_id for s in ready}
        remaining_specs = [s for s in remaining_specs if s.node_id not in ready_ids]

    await db.commit()

    ordered_nodes = [results[s.node_id] for s in specs if s.node_id in results]
    has_failure = any(n.status == "failed" for n in ordered_nodes)
    wf_status: str = "partial" if has_failure else "completed"

    # Build strictly-validated OmniCanvas workspace from actual node results (never fabricate failed nodes)
    blocks: List[OmniCanvasBlock] = []
    for n in ordered_nodes:
        if n.node_id == "generate_outfit":
            blocks.append(
                OmniCanvasBlock(
                    id="blk-outfit",
                    component_type="outfit_comparison",
                    title="OmniStudio Outfit Recommendations",
                    module="OmniStudio",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.node_id == "calculate_route":
            blocks.append(
                OmniCanvasBlock(
                    id="blk-route",
                    component_type="route_comparison",
                    title="OmniTransit Route Options",
                    module="OmniTransit",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.node_id in ("check_budget", "check_budget_alerts"):
            blocks.append(
                OmniCanvasBlock(
                    id="blk-budget",
                    component_type="budget_summary",
                    title="OmniFinance Budget Allowance",
                    module="OmniFinance",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.node_id == "find_documents":
            blocks.append(
                OmniCanvasBlock(
                    id="blk-docs",
                    component_type="document_citations",
                    title="OmniMemory Supporting Documents",
                    module="OmniMemory",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.node_id in ("compose_checklist", "retrieve_tasks"):
            blocks.append(
                OmniCanvasBlock(
                    id="blk-checklist",
                    component_type="task_checklist",
                    title="Preparation Checklist & Tasks",
                    module="OmniPlan",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.node_id == "evaluate_purchase":
            blocks.append(
                OmniCanvasBlock(
                    id="blk-purchase",
                    component_type="purchase_analysis",
                    title="OmniMarket Purchase Decision",
                    module="OmniMarket",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.node_id == "retrieve_schedule":
            blocks.append(
                OmniCanvasBlock(
                    id="blk-timeline",
                    component_type="event_timeline",
                    title="OmniPlan Schedule",
                    module="OmniPlan",
                    status="ready" if n.status == "completed" else "unavailable",
                    data=n.data or {"reason": n.error or "Unavailable"},
                )
            )
        elif n.status == "pending_confirmation":
            exec_id = (n.data or {}).get("execution_id")
            blocks.append(
                OmniCanvasBlock(
                    id=f"blk-confirm-{n.node_id}",
                    component_type="confirmation_interface",
                    title=f"Authorize {n.tool_name}",
                    module=n.module,
                    status="ready",
                    data=n.data or {},
                    permitted_actions=[
                        CanvasAction(
                            action_id=f"approve-{exec_id}",
                            label=f"Approve {n.tool_name}",
                            execution_id=exec_id,
                            requires_confirmation=True,
                            status="pending_confirmation",
                        )
                    ],
                )
            )

    workspace = OmniCanvasWorkspace(
        workspace_id=workflow_id,
        title=f"OmniCanvas · {workflow_type.replace('_', ' ').title()}",
        workflow_type=workflow_type,
        blocks=blocks,
    )

    completed_cnt = sum(1 for n in ordered_nodes if n.status == "completed")
    summary = (
        f"Executed {workflow_type.replace('_', ' ')} workflow: "
        f"{completed_cnt}/{len(ordered_nodes)} nodes completed"
        + (f" ({len(pending_confirmations)} awaiting confirmation)." if pending_confirmations else ".")
    )

    response = OmniLinkRunResponse(
        workflow_id=workflow_id,
        workflow_type=workflow_type,
        status=wf_status,  # type: ignore[arg-type]
        nodes=ordered_nodes,
        summary=summary,
        canvas=workspace,
        pending_confirmations=pending_confirmations,
        idempotent_replay=False,
    )
    if req.idempotency_key:
        _IDEMPOTENCY_CACHE[f"{user.id}:{req.idempotency_key}"] = response
    return response


async def confirm_omnilink_action(
    execution_id: str,
    approve: bool,
    user: User,
    db: AsyncSession,
) -> Dict[str, Any]:
    row = (
        await db.execute(
            select(AIToolExecution).where(
                AIToolExecution.id == execution_id,
                AIToolExecution.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if not row:
        raise NotFoundError("AIToolExecution")
    if row.status != "pending_confirmation":
        raise AppError("ALREADY_RESOLVED", "Action already resolved.", 409)

    if not approve:
        row.status = "rejected"
        await db.commit()
        return {"execution_id": row.id, "status": "rejected"}

    if row.tool_name == "create_reminder":
        args = row.arguments_json or {}
        rem = Reminder(
            user_id=user.id,
            title=str(args.get("title", "OmniLink Reminder"))[:200],
            remind_at=datetime.now(timezone.utc) + timedelta(hours=int(args.get("hours_from_now", 2))),
        )
        db.add(rem)
        await db.flush()
        row.result_json = {"reminder_id": rem.id}

    row.status = "executed"
    await db.commit()
    return {"execution_id": row.id, "status": "executed", "result": row.result_json}
