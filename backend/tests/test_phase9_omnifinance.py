import io
from datetime import datetime, timezone
import pytest
from httpx import AsyncClient
from PIL import Image


def _receipt_png() -> bytes:
    img = Image.new("RGB", (200, 300), (245, 245, 245))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Finance User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omnifinance_budgets_receipt_csv_goals_and_affordability(client: AsyncClient):
    tok_a = await _register(client, "fina@omnixperience.dev")
    tok_b = await _register(client, "finb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    month = datetime.now(timezone.utc).strftime("%Y-%m")

    # Custom category + monthly budget (₹1,000.00 = 100000 paise)
    cat = await client.post(
        "/api/v1/finance/categories",
        json={"name": "Commute", "kind": "expense"},
        headers=hdr_a,
    )
    assert cat.status_code == 201
    cat_id = cat.json()["data"]["id"]

    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": month, "limit_minor": 100000},
        headers=hdr_a,
    )

    # Receipt extraction
    rec = await client.post(
        "/api/v1/finance/receipts/extract",
        files={"file": ("cafe_450.png", _receipt_png(), "image/png")},
        data={"ocr_hint_text": "Total 850.00"},
        headers=hdr_a,
    )
    assert rec.status_code == 201
    extracted = rec.json()["data"]["extracted"]
    assert extracted["requires_user_review"] is True

    # User-corrected transaction (85000 paise -> 85% of budget -> triggers budget alert)
    tx_res = await client.post(
        "/api/v1/finance/transactions",
        json={
            "kind": "expense",
            "amount_minor": 85000,
            "category_id": cat_id,
            "merchant": "Metro & Cafe",
            "is_subscription": True,
            "receipt_storage_key": rec.json()["data"]["receipt_storage_key"],
            "ocr_confidence": extracted["ocr_confidence"],
        },
        headers=hdr_a,
    )
    assert tx_res.status_code == 201
    tx_id = tx_res.json()["data"]["id"]

    summary = await client.get(f"/api/v1/finance/summary?period_month={month}", headers=hdr_a)
    sdata = summary.json()["data"]
    assert sdata["remaining_budget_minor"] == 15000
    assert sdata["subscription_total_minor"] == 85000
    assert len(sdata["alerts"]) == 1

    # Purchase affordability (> 15000 remaining -> Budget Alert)
    aff = await client.post(
        "/api/v1/finance/analyze-purchase",
        json={"item_query": "Winter Coat", "price_minor": 50000, "category": "Outerwear"},
        headers=hdr_a,
    )
    assert aff.status_code == 200
    assert aff.json()["data"]["verdict"] == "Budget Alert"

    # CSV export & import
    csv_exp = await client.get("/api/v1/finance/export.csv", headers=hdr_a)
    assert csv_exp.status_code == 200
    assert "Metro & Cafe" in csv_exp.text

    csv_imp = await client.post(
        "/api/v1/finance/import.csv",
        files={"file": ("import.csv", b"kind,amount,currency,merchant\nexpense,12.50,INR,Bookstore\n", "text/csv")},
        headers=hdr_a,
    )
    assert csv_imp.status_code == 201
    assert csv_imp.json()["data"]["imported"] == 1

    # Goals & cross-user isolation
    goal = await client.post(
        "/api/v1/finance/goals",
        json={"title": "Travel", "target_minor": 100000},
        headers=hdr_a,
    )
    goal_id = goal.json()["data"]["id"]
    contrib = await client.patch(
        f"/api/v1/finance/goals/{goal_id}/contribute",
        json={"add_minor": 25000},
        headers=hdr_a,
    )
    assert contrib.json()["data"]["current_minor"] == 25000

    assert (await client.delete(f"/api/v1/finance/transactions/{tx_id}", headers=hdr_b)).status_code == 404
    assert (await client.patch(f"/api/v1/finance/goals/{goal_id}/contribute", json={"add_minor": 100}, headers=hdr_b)).status_code == 404
