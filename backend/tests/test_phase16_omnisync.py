import uuid
import pytest
from httpx import AsyncClient


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Sync User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omnisync_cross_device_conflicts_idempotency_deletion_and_auth(
    client: AsyncClient,
):
    tok_a = await _register(client, "synca@omnixperience.dev")
    tok_b = await _register(client, "syncb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # 1. Expired / unauthenticated session rejected with 401
    unauth = await client.get("/api/v1/sync/changes?since_version=0")
    assert unauth.status_code == 401

    garment_id = str(uuid.uuid4())
    mut_id = str(uuid.uuid4())
    tx_id = str(uuid.uuid4())
    ev_id = str(uuid.uuid4())

    # 2. Android client pushes wardrobe item, transaction, and calendar event
    batch1 = await client.post(
        "/api/v1/sync/batch",
        json={
            "device_id": "android-flutter",
            "last_synced_version": 0,
            "mutations": [
                {
                    "mutation_id": mut_id,
                    "entity_type": "wardrobe_item",
                    "entity_id": garment_id,
                    "mutation_type": "upsert",
                    "base_version": 0,
                    "payload_json": {
                        "name": "Android Captured Overshirt",
                        "macro_category": "Outerwear",
                        "primary_color": "Teal",
                    },
                },
                {
                    "mutation_id": str(uuid.uuid4()),
                    "entity_type": "transaction",
                    "entity_id": tx_id,
                    "mutation_type": "upsert",
                    "base_version": 0,
                    "payload_json": {"kind": "expense", "amount_minor": 45000, "merchant": "Metro"},
                },
                {
                    "mutation_id": str(uuid.uuid4()),
                    "entity_type": "calendar_event",
                    "entity_id": ev_id,
                    "mutation_type": "upsert",
                    "base_version": 0,
                    "payload_json": {
                        "title": "Design Sync",
                        "starts_at": "2026-12-18T09:00:00Z",
                        "ends_at": "2026-12-18T10:00:00Z",
                    },
                },
            ],
        },
        headers=hdr_a,
    )
    assert batch1.status_code == 200
    b1 = batch1.json()["data"]
    assert len(b1["applied"]) == 3
    v_after_1 = b1["server_sync_version"]

    # Web endpoint sees the garment created from Android
    wardrobe_res = await client.get("/api/v1/wardrobe", headers=hdr_a)
    assert wardrobe_res.status_code == 200
    assert any(w["id"] == garment_id for w in wardrobe_res.json()["data"])

    # 3. Idempotent replay of the exact same mutation_id does not duplicate
    replay = await client.post(
        "/api/v1/sync/batch",
        json={
            "device_id": "android-flutter",
            "last_synced_version": v_after_1,
            "mutations": [
                {
                    "mutation_id": mut_id,
                    "entity_type": "wardrobe_item",
                    "entity_id": garment_id,
                    "mutation_type": "upsert",
                    "base_version": 0,
                    "payload_json": {"name": "Android Captured Overshirt"},
                }
            ],
        },
        headers=hdr_a,
    )
    assert replay.status_code == 200
    assert garment_id in replay.json()["data"]["idempotent_replays"]

    # 4. Concurrent edit conflict detection (stale base_version=0 when server is v1+)
    conflict_batch = await client.post(
        "/api/v1/sync/batch",
        json={
            "device_id": "web-browser",
            "last_synced_version": 0,
            "mutations": [
                {
                    "mutation_id": str(uuid.uuid4()),
                    "entity_type": "wardrobe_item",
                    "entity_id": garment_id,
                    "mutation_type": "upsert",
                    "base_version": 0,
                    "payload_json": {"name": "Web Conflicting Name"},
                }
            ],
        },
        headers=hdr_a,
    )
    assert conflict_batch.status_code == 200
    conflicts = conflict_batch.json()["data"]["conflicts"]
    assert len(conflicts) == 1
    assert conflicts[0]["entity_id"] == garment_id

    # Explicit conflict resolution (accept_client)
    res_conf = await client.post(
        "/api/v1/sync/conflicts/resolve",
        json={
            "device_id": "web-browser",
            "entity_type": "wardrobe_item",
            "entity_id": garment_id,
            "resolution": "accept_client",
            "client_payload": {"name": "Web Resolved Name"},
        },
        headers=hdr_a,
    )
    assert res_conf.status_code == 200
    resolved_ver = res_conf.json()["data"]["version"]

    # 5. Deletion propagation (tombstone emitted in /sync/changes & soft-deleted in /wardrobe)
    del_batch = await client.post(
        "/api/v1/sync/batch",
        json={
            "device_id": "web-browser",
            "last_synced_version": resolved_ver,
            "mutations": [
                {
                    "mutation_id": str(uuid.uuid4()),
                    "entity_type": "wardrobe_item",
                    "entity_id": garment_id,
                    "mutation_type": "delete",
                    "base_version": resolved_ver,
                    "payload_json": {},
                }
            ],
        },
        headers=hdr_a,
    )
    assert del_batch.status_code == 200
    assert len(del_batch.json()["data"]["applied"]) == 1

    # Incremental delta pull sees the delete tombstone
    changes = await client.get(f"/api/v1/sync/changes?since_version={resolved_ver}", headers=hdr_a)
    assert changes.status_code == 200
    ch_list = changes.json()["data"]["changes"]
    assert any(c["entity_id"] == garment_id and c["mutation_type"] == "delete" for c in ch_list)

    # Cross-user isolation: User B sees 0 of User A's sync changes
    changes_b = await client.get("/api/v1/sync/changes?since_version=0", headers=hdr_b)
    assert changes_b.status_code == 200
    assert len(changes_b.json()["data"]["changes"]) == 0
