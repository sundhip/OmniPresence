from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient

from app.services.pulse_insights_service import is_in_quiet_hours


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Pulse User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


def test_quiet_hours_and_timezone_logic():
    # 18:00 UTC == 23:30 IST (Asia/Kolkata, +05:30) -> inside 22..7 quiet hours
    utc_dt = datetime(2026, 12, 8, 18, 0, tzinfo=timezone.utc)
    in_quiet_ist, hr_ist, _ = is_in_quiet_hours(utc_dt, "Asia/Kolkata", 22, 7)
    assert in_quiet_ist is True
    assert hr_ist == 23

    # Same 18:00 UTC == 13:00 EST (America/New_York, -05:00) -> outside 22..7 quiet hours
    in_quiet_est, hr_est, _ = is_in_quiet_hours(utc_dt, "America/New_York", 22, 7)
    assert in_quiet_est is False
    assert hr_est == 13


@pytest.mark.asyncio
async def test_oppulse_preferences_deduplication_dismissal_and_omniinsights(
    client: AsyncClient,
):
    tok_a = await _register(client, "pulsea@omnixperience.dev")
    tok_b = await _register(client, "pulseb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # Configure non-quiet window (0..0 disables quiet hours for deterministic test run)
    # and disable `laundry_reminder` category to verify category opt-out
    pref_res = await client.patch(
        "/api/v1/notifications/pulse/preferences",
        json={
            "opt_in_enabled": True,
            "timezone_name": "Asia/Kolkata",
            "quiet_hours_start": 0,
            "quiet_hours_end": 0,
            "max_daily_notifications": 10,
            "disabled_categories_json": ["laundry_reminder"],
        },
        headers=hdr_a,
    )
    assert pref_res.status_code == 200
    assert "laundry_reminder" in pref_res.json()["data"]["disabled_categories_json"]

    # Seed real threshold-triggering data for User A
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": month, "limit_minor": 100000},
        headers=hdr_a,
    )
    await client.post(
        "/api/v1/finance/transactions",
        json={"kind": "expense", "amount_minor": 85000, "merchant": "Groceries"},
        headers=hdr_a,
    )
    for idx in range(2):
        await client.post(
            "/api/v1/wardrobe",
            json={
                "name": f"Unworn Shirt {idx}",
                "macro_category": "Tops",
                "primary_color": "White",
                "availability_status": "in_laundry" if idx == 0 else "available",
            },
            headers=hdr_a,
        )
    soon = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
    await client.post(
        "/api/v1/planning/events",
        json={
            "title": "Evening Sync",
            "starts_at": soon,
            "ends_at": (datetime.now(timezone.utc) + timedelta(hours=3)).isoformat(),
        },
        headers=hdr_a,
    )
    await client.post(
        "/api/v1/planning/tasks",
        json={"title": "Submit deck", "priority": "high", "due_at": soon},
        headers=hdr_a,
    )

    # 1. Evaluate OP Pulse -> generates budget_alert, event_preparation, departure_reminder, etc.,
    #    and skips disabled `laundry_reminder`
    eval1 = await client.post("/api/v1/notifications/pulse/evaluate", headers=hdr_a)
    assert eval1.status_code == 200
    edata = eval1.json()["data"]
    assert edata["generated"] >= 3
    cats = {n["category"] for n in edata["notifications"]}
    assert "budget_alert" in cats
    assert "laundry_reminder" not in cats

    # 2. Duplicate prevention: second immediate run generates 0 duplicates
    eval2 = await client.post("/api/v1/notifications/pulse/evaluate", headers=hdr_a)
    assert eval2.status_code == 200
    assert eval2.json()["data"]["generated"] == 0

    # 3. Notification dismissal & cross-user isolation
    notif_id = edata["notifications"][0]["id"]
    assert (
        await client.post(f"/api/v1/notifications/{notif_id}/dismiss", headers=hdr_b)
    ).status_code == 404

    dis_res = await client.post(f"/api/v1/notifications/{notif_id}/dismiss", headers=hdr_a)
    assert dis_res.status_code == 200
    listed = await client.get("/api/v1/notifications", headers=hdr_a)
    assert all(n["id"] != notif_id for n in listed.json()["data"])

    # 4. OmniInsights analytics with explicit metric definitions
    ins = await client.get("/api/v1/notifications/insights", headers=hdr_a)
    assert ins.status_code == 200
    idata = ins.json()["data"]
    assert idata["budget_utilization"]["utilization_pct"] == 85.0
    assert "definition" in idata["wardrobe_usage"]
    assert "definition" in idata["garment_cost_per_wear"]
    assert "definition" in idata["task_completion"]
    assert "lifestyle_score" not in idata
