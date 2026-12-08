from datetime import datetime, timezone
import pytest
from httpx import AsyncClient


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Plan User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omniplan_events_timezone_recurrence_ics_prepare_tasks_and_isolation(
    client: AsyncClient,
):
    tok_a = await _register(client, "plana@omnixperience.dev")
    tok_b = await _register(client, "planb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # Seed wardrobe + finance budget for User A so prepare_event retrieves real cross-module data
    await client.post(
        "/api/v1/wardrobe",
        json={"name": "Charcoal Blazer", "macro_category": "Outerwear", "primary_color": "Charcoal"},
        headers=hdr_a,
    )
    await client.post(
        "/api/v1/wardrobe",
        json={"name": "White Dress Shirt", "macro_category": "Tops", "primary_color": "White"},
        headers=hdr_a,
    )
    await client.post(
        "/api/v1/wardrobe",
        json={"name": "Navy Trousers", "macro_category": "Bottoms", "primary_color": "Navy"},
        headers=hdr_a,
    )
    await client.post(
        "/api/v1/wardrobe",
        json={"name": "Black Oxford Shoes", "macro_category": "Footwear", "primary_color": "Black"},
        headers=hdr_a,
    )
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": month, "limit_minor": 500000},
        headers=hdr_a,
    )

    # 1. Create recurring event
    ev_res = await client.post(
        "/api/v1/planning/events",
        json={
            "title": "Board Presentation",
            "description": "Quarterly review",
            "location": "Bengaluru HQ",
            "starts_at": "2026-12-10T09:00:00Z",
            "ends_at": "2026-12-10T10:30:00Z",
            "timezone_name": "Asia/Kolkata",
            "recurrence_rule": "weekly",
            "occasion_type": "presentation",
        },
        headers=hdr_a,
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["data"]["id"]

    # 2. List with search + ZoneInfo timezone conversion
    list_res = await client.get(
        "/api/v1/planning/events?q=Board&tz=Asia/Kolkata",
        headers=hdr_a,
    )
    assert list_res.status_code == 200
    items = list_res.json()["data"]
    assert len(items) == 1
    assert "+05:30" in items[0]["starts_at"]

    # 3. Recurrence expansion
    occ_res = await client.get(
        f"/api/v1/planning/events/{ev_id}/occurrences?count=3",
        headers=hdr_a,
    )
    assert occ_res.status_code == 200
    assert len(occ_res.json()["data"]) == 3

    # 4. .ics export & import
    ics_exp = await client.get("/api/v1/planning/events/export.ics", headers=hdr_a)
    assert ics_exp.status_code == 200
    assert "BEGIN:VCALENDAR" in ics_exp.text
    assert "SUMMARY:Board Presentation" in ics_exp.text

    ics_payload = (
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"
        "BEGIN:VEVENT\r\nSUMMARY:Imported Sync\r\n"
        "DTSTART:20261215T100000Z\r\nDTEND:20261215T110000Z\r\n"
        "END:VEVENT\r\nEND:VCALENDAR\r\n"
    )
    ics_imp = await client.post(
        "/api/v1/planning/events/import.ics",
        files={"file": ("calendar.ics", ics_payload.encode("utf-8"), "text/calendar")},
        headers=hdr_a,
    )
    assert ics_imp.status_code == 201
    assert ics_imp.json()["data"]["imported"] == 1

    # 5. Cross-module event preparation + checklist toggle
    prep_res = await client.post(
        f"/api/v1/planning/events/{ev_id}/prepare",
        headers=hdr_a,
    )
    assert prep_res.status_code == 200
    prep_data = prep_res.json()["data"]
    assert prep_data["remaining_budget_minor"] == 500000
    assert prep_data["outfit_suggestion"] is not None
    assert len(prep_data["checklist"]) >= 1
    assert prep_data["suggested_departure"]

    first_item_id = prep_data["checklist"][0]["id"]
    chk_res = await client.patch(
        f"/api/v1/planning/checklist-items/{first_item_id}?is_checked=true",
        headers=hdr_a,
    )
    assert chk_res.status_code == 200
    assert chk_res.json()["data"]["is_checked"] is True
    assert chk_res.json()["data"]["readiness_score"] > 0

    # 6. Tasks & subtasks + completion tracking
    parent_res = await client.post(
        "/api/v1/planning/tasks",
        json={"title": "Finalize slides", "priority": "high", "event_id": ev_id},
        headers=hdr_a,
    )
    assert parent_res.status_code == 201
    parent_id = parent_res.json()["data"]["id"]

    sub_res = await client.post(
        "/api/v1/planning/tasks",
        json={"title": "Export PDF handout", "priority": "medium", "parent_task_id": parent_id},
        headers=hdr_a,
    )
    assert sub_res.status_code == 201
    sub_id = sub_res.json()["data"]["id"]

    done_res = await client.patch(
        f"/api/v1/planning/tasks/{sub_id}",
        json={"status": "done"},
        headers=hdr_a,
    )
    assert done_res.status_code == 200
    assert done_res.json()["data"]["status"] == "done"
    assert done_res.json()["data"]["completed_at"] is not None

    # 7. Reminders
    rem_res = await client.post(
        "/api/v1/planning/reminders",
        json={"title": "Depart for HQ", "remind_at": "2026-12-10T08:15:00Z", "event_id": ev_id},
        headers=hdr_a,
    )
    assert rem_res.status_code == 201

    # 8. Cross-user isolation (User B gets 404 on User A's event & task)
    assert (
        await client.patch(
            f"/api/v1/planning/events/{ev_id}",
            json={"title": "Hijacked"},
            headers=hdr_b,
        )
    ).status_code == 404
    assert (
        await client.post(f"/api/v1/planning/events/{ev_id}/prepare", headers=hdr_b)
    ).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/planning/tasks/{parent_id}",
            json={"status": "done"},
            headers=hdr_b,
        )
    ).status_code == 404
