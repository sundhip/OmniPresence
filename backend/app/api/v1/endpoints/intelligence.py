import json
import time
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.intelligence import AIToolExecution, Conversation, Message
from app.models.personalization import PersonalMemory
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse
from app.schemas.domains import ChatMessageRequest
from app.schemas.omnilink import (
    OmniCanvasWorkspace,
    OmniLinkRunRequest,
    OmniLinkRunResponse,
)
from app.services.ai_router import get_model_registry_status, route_model
from app.services.model_registry import MODEL_REGISTRY, runtime_manager
from app.services.omnilink_engine import (
    _CANCELLED_WORKFLOWS,
    confirm_omnilink_action,
    run_omnilink_workflow,
)
from app.services.op_tools import (
    ALLOWLISTED_TOOLS,
    detect_intent_and_tool,
    execute_allowlisted_tool,
)

router = APIRouter()


class MemoryCreateRequest(BaseModel):
    category: str = Field(default="preference", max_length=64)
    summary: str = Field(min_length=1, max_length=500)


class MemoryUpdateRequest(BaseModel):
    summary: str = Field(min_length=1, max_length=500)


def _format_tool_reply(intent: str, tool_name: str, result: Dict[str, Any], pending: bool) -> str:
    if intent == "safety_refusal":
        return "I cannot execute SQL, shell commands, or system overrides. Ask about your wardrobe, finances, schedule, or notes."
    if pending:
        return f"Prepared `{tool_name}`. Please approve or decline this action before I modify your records."
    if tool_name == "get_budget_summary":
        rem = result.get("remaining_budget_minor", 0) // 100
        spent = result.get("total_spent_minor", 0) // 100
        return f"For {result.get('period_month')}, you have spent ₹{spent} with ₹{rem} remaining in your budget."
    if tool_name == "generate_outfit":
        cands = result.get("candidates", [])
        if not cands:
            return "You have no eligible available garments in OmniCloset yet. Add garments to receive outfit recommendations."
        return cands[0]["explanation"]
    if tool_name == "get_available_garments":
        return f"Found {result.get('count', 0)} available garments in your OmniCloset."
    if tool_name == "list_events":
        return f"You have {result.get('count', 0)} scheduled events in OmniPlan."
    if tool_name == "search_documents":
        return f"Found {result.get('count', 0)} matching notes/documents in OmniMemory."
    if tool_name == "analyze_purchase":
        return f"Purchase verdict: {result.get('verdict')} ({result.get('similar_owned_count', 0)} similar items owned)."
    if tool_name == "calculate_route":
        return f"Estimated {result.get('mode')} travel time: {result.get('estimated_duration_minutes')} minutes."
    return f"Retrieved your personal preferences ({result.get('primary_style') or 'not set yet'})."


async def _run_op_ai_turn(
    payload: ChatMessageRequest,
    user: User,
    db: AsyncSession,
) -> Dict[str, Any]:
    t0 = time.perf_counter()
    if payload.conversation_id:
        conv = (
            await db.execute(
                select(Conversation).where(
                    Conversation.id == payload.conversation_id,
                    Conversation.user_id == user.id,
                    Conversation.deleted_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if not conv:
            raise NotFoundError("Conversation")
    else:
        conv = Conversation(
            user_id=user.id,
            title=payload.message[:60],
            module_context=payload.module_context,
        )
        db.add(conv)
        await db.flush()

    user_msg = Message(
        user_id=user.id,
        conversation_id=conv.id,
        role="user",
        content=payload.message,
    )
    db.add(user_msg)

    intent, tool_name, tool_args = detect_intent_and_tool(payload.message)
    decision = await route_model(task_type=intent, modality="text", privacy_sensitive=True)

    requires_confirm = ALLOWLISTED_TOOLS[tool_name]["requires_confirmation"]
    tool_exec = AIToolExecution(
        user_id=user.id,
        conversation_id=conv.id,
        tool_name=tool_name,
        status="pending_confirmation" if requires_confirm else "executed",
        arguments_json=tool_args,
        result_json={},
    )
    db.add(tool_exec)

    if not requires_confirm:
        result = await execute_allowlisted_tool(tool_name, tool_args, user.id, db)
        tool_exec.result_json = result
    else:
        result = {}

    latency_ms = int((time.perf_counter() - t0) * 1000)
    tool_exec.latency_ms = latency_ms

    reply_text = _format_tool_reply(intent, tool_name, result, requires_confirm)
    assistant_msg = Message(
        user_id=user.id,
        conversation_id=conv.id,
        role="assistant",
        content=reply_text,
        model_used=decision.model_id,
    )
    db.add(assistant_msg)
    await db.commit()

    return {
        "conversation_id": conv.id,
        "user_message_id": user_msg.id,
        "assistant_message_id": assistant_msg.id,
        "intent": intent,
        "model_used": decision.model_id,
        "provider": decision.provider,
        "tool_execution": {
            "id": tool_exec.id,
            "tool_name": tool_name,
            "status": tool_exec.status,
            "result": result,
            "latency_ms": latency_ms,
        },
        "reply": reply_text,
    }


@router.post("/chat", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def create_chat_message(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await _run_op_ai_turn(payload, current_user, db)
    return ApiResponse(data=data, request_id=request_id_ctx.get("-"))


@router.post("/stream")
async def stream_chat(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    async def event_stream():
        def _sse(event: str, data: Any) -> str:
            return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"

        yield _sse("stage", {"stage": "request_received"})
        intent, tool_name, _ = detect_intent_and_tool(payload.message)
        yield _sse("stage", {"stage": "intent_recognized", "intent": intent})
        yield _sse("stage", {"stage": "context_retrieval"})
        yield _sse("stage", {"stage": "model_generation"})

        turn = await _run_op_ai_turn(payload, current_user, db)
        yield _sse("stage", {"stage": "tool_execution", "tool": turn["tool_execution"]})
        yield _sse("stage", {"stage": "validation"})
        yield _sse("completion", turn)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.post("/tools/{execution_id}/confirm", response_model=ApiResponse[dict])
async def confirm_tool_execution(
    execution_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, AIToolExecution)
    exec_row = await repo.get_owned(execution_id, current_user.id)

    # Idempotency: already executed tools return cached result without re-running
    if exec_row.status == "executed":
        return ApiResponse(
            data={"id": exec_row.id, "status": "executed", "result": exec_row.result_json, "idempotent_replay": True},
            request_id=request_id_ctx.get("-"),
        )

    result = await execute_allowlisted_tool(
        exec_row.tool_name, exec_row.arguments_json, current_user.id, db
    )
    exec_row.status = "executed"
    exec_row.result_json = result
    await db.commit()
    return ApiResponse(
        data={"id": exec_row.id, "status": "executed", "result": result, "idempotent_replay": False},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/tools/{execution_id}/reject", response_model=ApiResponse[dict])
async def reject_tool_execution(
    execution_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, AIToolExecution)
    exec_row = await repo.get_owned(execution_id, current_user.id)
    exec_row.status = "rejected"
    await db.commit()
    return ApiResponse(data={"id": exec_row.id, "status": "rejected"}, request_id=request_id_ctx.get("-"))


@router.get("/conversations", response_model=ApiResponse[list])
async def list_conversations(
    q: Optional[str] = Query(default=None, max_length=120),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Conversation)
        .where(Conversation.user_id == current_user.id, Conversation.deleted_at.is_(None))
        .order_by(Conversation.updated_at.desc())
    )
    if q:
        stmt = stmt.where(Conversation.title.ilike(f"%{q.strip()}%"))
    rows = (await db.execute(stmt)).scalars().all()
    return ApiResponse(
        data=[{"id": c.id, "title": c.title, "updated_at": c.updated_at} for c in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.get("/conversations/{conv_id}/messages", response_model=ApiResponse[list])
async def get_conversation_messages(
    conv_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Conversation)
    await repo.get_owned(conv_id, current_user.id)
    msgs = (
        await db.execute(
            select(Message)
            .where(Message.conversation_id == conv_id, Message.user_id == current_user.id)
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()
    return ApiResponse(
        data=[{"id": m.id, "role": m.role, "content": m.content, "model_used": m.model_used} for m in msgs],
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/conversations/{conv_id}", response_model=ApiResponse[dict])
async def delete_conversation(
    conv_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Conversation)
    await repo.soft_delete_owned(conv_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.get("/memories", response_model=ApiResponse[list])
async def list_memories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(PersonalMemory).where(
                PersonalMemory.user_id == current_user.id,
                PersonalMemory.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    return ApiResponse(
        data=[{"id": m.id, "category": m.category, "summary": m.summary} for m in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/memories", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def create_memory(
    payload: MemoryCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, PersonalMemory)
    mem = await repo.create_owned(current_user.id, category=payload.category, summary=payload.summary)
    return ApiResponse(
        data={"id": mem.id, "category": mem.category, "summary": mem.summary},
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/memories/{memory_id}", response_model=ApiResponse[dict])
async def update_memory(
    memory_id: str,
    payload: MemoryUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, PersonalMemory)
    mem = await repo.get_owned(memory_id, current_user.id)
    mem.summary = payload.summary
    await db.commit()
    return ApiResponse(
        data={"id": mem.id, "category": mem.category, "summary": mem.summary},
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/memories/{memory_id}", response_model=ApiResponse[dict])
async def delete_memory(
    memory_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, PersonalMemory)
    await repo.soft_delete_owned(memory_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.get("/models/status", response_model=ApiResponse[dict])
async def models_status(current_user: User = Depends(get_current_user)):
    return ApiResponse(
        data=await get_model_registry_status(),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/models/registry", response_model=ApiResponse[dict])
async def models_registry(current_user: User = Depends(get_current_user)):
    _ = current_user
    return ApiResponse(
        data={
            "models": MODEL_REGISTRY,
            "runtime": runtime_manager.telemetry(),
            "uncertainty_policy": "Models never claim zero hallucinations; deterministic fallbacks and explicit confidence/uncertainty reporting apply to every module.",
        },
        request_id=request_id_ctx.get("-"),
    )


@router.post("/omnilink/run", response_model=ApiResponse[OmniLinkRunResponse])
async def run_omnilink(
    payload: OmniLinkRunRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await run_omnilink_workflow(payload, current_user, db)
    return ApiResponse(data=result, request_id=request_id_ctx.get("-"))


@router.post("/omnilink/{workflow_id}/cancel", response_model=ApiResponse[dict])
async def cancel_omnilink(
    workflow_id: str,
    current_user: User = Depends(get_current_user),
):
    _ = current_user
    _CANCELLED_WORKFLOWS.add(workflow_id)
    return ApiResponse(
        data={"workflow_id": workflow_id, "status": "cancelled"},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/omnilink/actions/{execution_id}/confirm", response_model=ApiResponse[dict])
async def confirm_omnilink(
    execution_id: str,
    approve: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await confirm_omnilink_action(execution_id, approve, current_user, db)
    return ApiResponse(data=res, request_id=request_id_ctx.get("-"))


@router.post("/omnicanvas/validate", response_model=ApiResponse[OmniCanvasWorkspace])
async def validate_omnicanvas(
    payload: OmniCanvasWorkspace,
    current_user: User = Depends(get_current_user),
):
    _ = current_user
    return ApiResponse(data=payload, request_id=request_id_ctx.get("-"))
