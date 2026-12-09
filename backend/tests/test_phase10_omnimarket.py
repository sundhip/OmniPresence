from datetime import datetime, timezone
import pytest
from httpx import AsyncClient


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Market User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omnimarket_provider_honesty_custom_product_analysis_and_wishlist(client: AsyncClient):
    tok_a = await _register(client, "mkta@omnixperience.dev")
    tok_b = await _register(client, "mktb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # Provider status reports unconfigured retail APIs honestly
    st = await client.get("/api/v1/marketplace/providers/status", headers=hdr_a)
    assert st.status_code == 200
    assert st.json()["data"]["amazon_paapi"]["status"] == "not_configured"
    assert st.json()["data"]["sample_demo"]["status"] == "active_isolated_demo"

    # Custom user-entered product visible to User A, isolated from User B
    cust = await client.post(
        "/api/v1/marketplace/products/custom",
        json={"title": "Selvedge Denim Jacket", "category": "Outerwear", "color": "Navy", "price_minor": 450000},
        headers=hdr_a,
    )
    assert cust.status_code == 201

    search_a = await client.get("/api/v1/marketplace/search?include_sample_demo=false", headers=hdr_a)
    assert len(search_a.json()["data"]["items"]) == 1
    search_b = await client.get("/api/v1/marketplace/search?include_sample_demo=false", headers=hdr_b)
    assert len(search_b.json()["data"]["items"]) == 0

    # Purchase analysis detects redundancy when user already owns >=2 similar garments
    for idx in range(2):
        await client.post(
            "/api/v1/wardrobe",
            json={"name": f"Navy Jacket {idx}", "macro_category": "Outerwear", "primary_color": "Navy"},
            headers=hdr_a,
        )

    month = datetime.now(timezone.utc).strftime("%Y-%m")
    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": month, "limit_minor": 1000000},
        headers=hdr_a,
    )

    ana = await client.post(
        "/api/v1/marketplace/analyze",
        json={
            "item_query": "Selvedge Denim Jacket",
            "price_minor": 450000,
            "category": "Outerwear",
            "color": "Navy",
            "expected_wears": 30,
        },
        headers=hdr_a,
    )
    assert ana.status_code == 200
    assert ana.json()["data"]["verdict"] == "High Redundancy"
    assert ana.json()["data"]["estimated_cpw_minor"] == 15000

    # Wishlist persistence & isolation
    wl = await client.post(
        "/api/v1/marketplace/wishlist",
        json={"title": "Selvedge Denim Jacket", "target_price_minor": 400000},
        headers=hdr_a,
    )
    assert wl.status_code == 201
    wl_id = wl.json()["data"]["id"]
    assert (await client.delete(f"/api/v1/marketplace/wishlist/{wl_id}", headers=hdr_b)).status_code == 404
    assert (await client.delete(f"/api/v1/marketplace/wishlist/{wl_id}", headers=hdr_a)).status_code == 200
