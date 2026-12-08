from datetime import datetime, timezone
import pytest
from httpx import AsyncClient

from app.schemas.omnilink import CANVAS_COMPONENT_TYPES


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Link User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omnilink_three_workflows_confirmation_partial_failure_and_canvas_registry(
    client: AsyncClient,
):
    tok_a = await _register(client, "linka@omnixperience.dev")
    tok_b = await _register(client, "linkb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # Seed cross-module state for User A
    for name, cat in [
        ("White Shirt", "Tops"),
        ("Charcoal Trousers", "Bottoms"),
        ("Black Oxfords", "Footwear"),
        ("Navy Blazer", "Outerwear"),
    ]:
        await client.post(
            "/api/v1/wardrobe",
            json={"name": name, "macro_category": cat, "primary_color": "Navy"},
            headers=hdr_a,
        )
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": month, "limit_minor": 600000},
        headers=hdr_a,
    )
    ev_res = await client.post(
        "/api/v1/planning/events",
        json={
            "title": "Executive Demo",
            "location": "Bengaluru HQ",
            "starts_at": "2026-12-16T10:00:00Z",
            "ends_at": "2026-12-16T11:30:00Z",
            "occasion_type": "presentation",
        },
        headers=hdr_a,
    )
    ev_id = ev_res.json()["data"]["id"]
    await client.post(
        "/api/v1/planning/tasks",
        json={"title": "Verify slide deck", "priority": "high"},
        headers=hdr_a,
    )
    await client.post(
        "/api/v1/knowledge/documents",
        json={"title": "Executive Demo Notes", "content_text": "Key metrics and roadmap slides."},
        headers=hdr_a,
    )

    # Workflow 1: Event Preparation + Idempotency + Confirmation Gate + Cross-User Isolation
    wf1 = await client.post(
        "/api/v1/intelligence/omnilink/run",
        json={
            "workflow_type": "event_preparation",
            "event_id": ev_id,
            "idempotency_key": "evt-prep-1",
        },
        headers=hdr_a,
    )
    assert wf1.status_code == 200
    d1 = wf1.json()["data"]
    assert d1["status"] == "completed"
    assert d1["idempotent_replay"] is False
    assert all(b["component_type"] in CANVAS_COMPONENT_TYPES for b in d1["canvas"]["blocks"])
    assert len(d1["pending_confirmations"]) == 1
    exec_id = d1["pending_confirmations"][0]["execution_id"]

    # Idempotent replay
    wf1_replay = await client.post(
        "/api/v1/intelligence/omnilink/run",
        json={
            "workflow_type": "event_preparation",
            "event_id": ev_id,
            "idempotency_key": "evt-prep-1",
        },
        headers=hdr_a,
    )
    assert wf1_replay.json()["data"]["idempotent_replay"] is True

    # Unauthorized user B cannot confirm User A's action
    assert (
        await client.post(
            f"/api/v1/intelligence/omnilink/actions/{exec_id}/confirm?approve=true",
            headers=hdr_b,
        )
    ).status_code == 404

    # User A approves -> executes reminder creation
    conf = await client.post(
        f"/api/v1/intelligence/omnilink/actions/{exec_id}/confirm?approve=true",
        headers=hdr_a,
    )
    assert conf.status_code == 200
    assert conf.json()["data"]["status"] == "executed"

    # Workflow 2: Purchase Analysis
    wf2 = await client.post(
        "/api/v1/intelligence/omnilink/run",
        json={
            "workflow_type": "purchase_analysis",
            "item_query": "Linen Overshirt",
            "price_minor": 280000,
            "category": "Outerwear",
        },
        headers=hdr_a,
    )
    assert wf2.status_code == 200
    d2 = wf2.json()["data"]
    assert d2["workflow_type"] == "purchase_analysis"
    assert any(b["component_type"] == "purchase_analysis" for b in d2["canvas"]["blocks"])
    assert all(b["component_type"] in CANVAS_COMPONENT_TYPES for b in d2["canvas"]["blocks"])

    # Workflow 3: Daily Preparation
    wf3 = await client.post(
        "/api/v1/intelligence/omnilink/run",
        json={"workflow_type": "daily_preparation"},
        headers=hdr_a,
    )
    assert wf3.status_code == 200
    d3 = wf3.json()["data"]
    assert d3["workflow_type"] == "daily_preparation"
    assert any(b["component_type"] == "event_timeline" for b in d3["canvas"]["blocks"])
    assert all(b["component_type"] in CANVAS_COMPONENT_TYPES for b in d3["canvas"]["blocks"])

    # Partial failure handling: failed node never fabricates results
    wf_partial = await client.post(
        "/api/v1/intelligence/omnilink/run",
        json={"workflow_type": "event_preparation", "event_id": ev_id, "fail_node": "find_documents"},
        headers=hdr_a,
    )
    assert wf_partial.status_code == 200
    dp = wf_partial.json()["data"]
    assert dp["status"] == "partial"
    doc_blk = next(b for b in dp["canvas"]["blocks"] if b["component_type"] == "document_citations")
    assert doc_blk["status"] == "unavailable"

    # OmniCanvas strict registry rejects unregistered component types
    bad_canvas = await client.post(
        "/api/v1/intelligence/omnicanvas/validate",
        json={
            "workspace_id": "w1",
            "title": "Bad",
            "workflow_type": "daily_preparation",
            "blocks": [
                {
                    "id": "b1",
                    "component_type": "raw_html_script",
                    "title": "XSS",
                    "module": "OP AI",
                    "data": {},
                }
            ],
        },
        headers=hdr_a,
    )
    assert bad_canvas.status_code == 422
