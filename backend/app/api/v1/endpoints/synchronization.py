from typing import Any, Dict, List, Literal, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.schemas.common import ApiResponse
from app.services.omnisync_service import (
    apply_sync_batch,
    list_sync_changes,
    resolve_sync_conflict,
)

router = APIRouter()


class SyncMutationIn(BaseModel):
    id: Optional[str] = None
    mutation_id: Optional[str] = None
    entity_type: str = Field(min_length=1, max_length=64)
    entity_id: str = Field(min_length=1, max_length=64)
    mutation_type: Literal["upsert", "delete"] = "upsert"
    version: Optional[int] = None
    base_version: Optional[int] = None
    payload_json: Optional[Dict[str, Any]] = None
    payload: Optional[Dict[str, Any]] = None


class SyncBatchIn(BaseModel):
    device_id: str = Field(default="web-client", min_length=1, max_length=120)
    last_synced_version: int = Field(default=0, ge=0)
    mutations: List[SyncMutationIn] = Field(default_factory=list)


class ConflictResolveIn(BaseModel):
    device_id: str = Field(default="web-client", min_length=1, max_length=120)
    entity_type: str
    entity_id: str
    resolution: Literal["keep_server", "accept_client"]
    client_payload: Optional[Dict[str, Any]] = None


@router.post("/batch", response_model=ApiResponse[dict])
async def sync_batch(
    payload: SyncBatchIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    muts = [m.model_dump() for m in payload.mutations]
    result = await apply_sync_batch(db, current_user.id, payload.device_id, muts)
    return ApiResponse(data=result, request_id=request_id_ctx.get("-"))


@router.get("/changes", response_model=ApiResponse[dict])
async def sync_changes(
    since_version: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await list_sync_changes(db, current_user.id, since_version=since_version, limit=limit)
    return ApiResponse(data=result, request_id=request_id_ctx.get("-"))


@router.post("/conflicts/resolve", response_model=ApiResponse[dict])
async def sync_resolve_conflict(
    payload: ConflictResolveIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await resolve_sync_conflict(
        db=db,
        user_id=current_user.id,
        device_id=payload.device_id,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        resolution=payload.resolution,
        client_payload=payload.client_payload,
    )
    return ApiResponse(data=result, request_id=request_id_ctx.get("-"))
