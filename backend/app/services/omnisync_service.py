from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Type
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.finance import FinancialTransaction
from app.models.identity import UserPreference
from app.models.knowledge import Document
from app.models.outfits import Outfit
from app.models.personalization import PersonalMemory
from app.models.planning import CalendarEvent, Task
from app.models.system import Notification, SyncRecord
from app.models.wardrobe import WardrobeItem

ENTITY_MODELS: Dict[str, Type[Any]] = {
    "wardrobe_item": WardrobeItem,
    "outfit": Outfit,
    "transaction": FinancialTransaction,
    "calendar_event": CalendarEvent,
    "task": Task,
    "preference": UserPreference,
    "memory": PersonalMemory,
    "document": Document,
    "notification": Notification,
}


def _coerce_payload_fields(model: Type[Any], payload: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for k, v in payload.items():
        if k in ("id", "user_id", "created_at") or not hasattr(model, k):
            continue
        if isinstance(v, str) and k in (
            "starts_at",
            "ends_at",
            "due_at",
            "occurred_at",
            "remind_at",
            "last_worn_at",
        ):
            try:
                out[k] = datetime.fromisoformat(v.replace("Z", "+00:00"))
                continue
            except ValueError:
                pass
        out[k] = v
    if model is FinancialTransaction and "occurred_at" not in out:
        out["occurred_at"] = datetime.now(timezone.utc)
    return out


def _serialize_entity(obj: Any) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for col in obj.__table__.columns:
        val = getattr(obj, col.name, None)
        if isinstance(val, datetime):
            out[col.name] = val.isoformat()
        else:
            out[col.name] = val
    return out


async def _next_user_version(db: AsyncSession, user_id: str) -> int:
    max_v = (
        await db.execute(
            select(func.max(SyncRecord.version)).where(SyncRecord.user_id == user_id)
        )
    ).scalar_one_or_none()
    return int(max_v or 0) + 1


async def _current_entity_version(
    db: AsyncSession, user_id: str, entity_type: str, entity_id: str
) -> int:
    max_v = (
        await db.execute(
            select(func.max(SyncRecord.version)).where(
                SyncRecord.user_id == user_id,
                SyncRecord.entity_type == entity_type,
                SyncRecord.entity_id == entity_id,
            )
        )
    ).scalar_one_or_none()
    return int(max_v or 0)


async def apply_sync_batch(
    db: AsyncSession,
    user_id: str,
    device_id: str,
    mutations: List[Dict[str, Any]],
) -> Dict[str, Any]:
    applied: List[Dict[str, Any]] = []
    replayed: List[str] = []
    conflicts: List[Dict[str, Any]] = []
    rejected: List[Dict[str, Any]] = []

    for mut in mutations:
        mut_id = str(mut.get("mutation_id") or mut.get("id") or "")
        entity_type = str(mut.get("entity_type", ""))
        entity_id = str(mut.get("entity_id", ""))
        mutation_type = str(mut.get("mutation_type", "upsert"))
        base_version = int(mut.get("base_version") or mut.get("version") or 0)
        payload = mut.get("payload_json") or mut.get("payload") or {}

        if entity_type not in ENTITY_MODELS:
            rejected.append({"entity_id": entity_id, "reason": f"Unsupported entity_type: {entity_type}"})
            continue

        # Idempotency check via mutation_id stored in payload_json["_mutation_id"]
        if mut_id:
            existing_muts = (
                await db.execute(
                    select(SyncRecord).where(
                        SyncRecord.user_id == user_id,
                        SyncRecord.entity_id == entity_id,
                    )
                )
            ).scalars().all()
            if any((r.payload_json or {}).get("_mutation_id") == mut_id for r in existing_muts):
                replayed.append(entity_id)
                continue

        model = ENTITY_MODELS[entity_type]
        server_ver = await _current_entity_version(db, user_id, entity_type, entity_id)

        existing_obj = (
            await db.execute(
                select(model).where(model.id == entity_id, model.user_id == user_id)
            )
        ).scalar_one_or_none()

        # Conflict detection: if server has a newer version than client's base_version
        if server_ver > 0 and base_version < server_ver:
            conflicts.append(
                {
                    "entity_type": entity_type,
                    "entity_id": entity_id,
                    "client_base_version": base_version,
                    "server_version": server_ver,
                    "client_payload": payload,
                    "server_snapshot": _serialize_entity(existing_obj) if existing_obj else None,
                }
            )
            continue

        new_ver = await _next_user_version(db, user_id)

        if mutation_type == "delete":
            if existing_obj and hasattr(existing_obj, "deleted_at"):
                existing_obj.deleted_at = datetime.now(timezone.utc)
        else:
            coerced = _coerce_payload_fields(model, payload)
            if existing_obj:
                for k, v in coerced.items():
                    setattr(existing_obj, k, v)
                if hasattr(existing_obj, "deleted_at"):
                    existing_obj.deleted_at = None
            else:
                coerced["id"] = entity_id
                coerced["user_id"] = user_id
                db.add(model(**coerced))

        record_payload = {**payload}
        if mut_id:
            record_payload["_mutation_id"] = mut_id
        db.add(
            SyncRecord(
                user_id=user_id,
                device_id=device_id,
                entity_type=entity_type,
                entity_id=entity_id,
                mutation_type=mutation_type,
                version=new_ver,
                payload_json=record_payload,
            )
        )
        await db.flush()
        applied.append({"entity_type": entity_type, "entity_id": entity_id, "version": new_ver})

    await db.commit()
    latest_ver = await _next_user_version(db, user_id) - 1
    return {
        "device_id": device_id,
        "applied": applied,
        "idempotent_replays": replayed,
        "conflicts": conflicts,
        "rejected": rejected,
        "server_sync_version": latest_ver,
    }


async def list_sync_changes(
    db: AsyncSession,
    user_id: str,
    since_version: int = 0,
    limit: int = 100,
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            select(SyncRecord)
            .where(
                SyncRecord.user_id == user_id,
                SyncRecord.version > since_version,
            )
            .order_by(SyncRecord.version.asc())
            .limit(limit)
        )
    ).scalars().all()
    latest = await _next_user_version(db, user_id) - 1
    return {
        "since_version": since_version,
        "server_sync_version": latest,
        "changes": [
            {
                "id": r.id,
                "device_id": r.device_id,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "mutation_type": r.mutation_type,
                "version": r.version,
                "payload_json": r.payload_json,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }


async def resolve_sync_conflict(
    db: AsyncSession,
    user_id: str,
    device_id: str,
    entity_type: str,
    entity_id: str,
    resolution: str,
    client_payload: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    if entity_type not in ENTITY_MODELS:
        raise NotFoundError("SyncEntity")
    model = ENTITY_MODELS[entity_type]
    obj = (
        await db.execute(select(model).where(model.id == entity_id, model.user_id == user_id))
    ).scalar_one_or_none()
    if not obj:
        raise NotFoundError(entity_type)

    if resolution == "accept_client" and client_payload:
        for k, v in client_payload.items():
            if k not in ("id", "user_id", "created_at") and hasattr(obj, k):
                setattr(obj, k, v)
        new_ver = await _next_user_version(db, user_id)
        db.add(
            SyncRecord(
                user_id=user_id,
                device_id=device_id,
                entity_type=entity_type,
                entity_id=entity_id,
                mutation_type="upsert",
                version=new_ver,
                payload_json=client_payload,
            )
        )
        await db.commit()
        return {"entity_id": entity_id, "resolution": "accept_client", "version": new_ver}

    server_ver = await _current_entity_version(db, user_id, entity_type, entity_id)
    return {
        "entity_id": entity_id,
        "resolution": "keep_server",
        "version": server_ver,
        "server_snapshot": _serialize_entity(obj),
    }
