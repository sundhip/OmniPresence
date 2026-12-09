from datetime import datetime, timezone
import pytest
from httpx import AsyncClient


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Transit User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omnitransit_providers_locations_routes_event_prep_and_isolation(
    client: AsyncClient,
):
    tok_a = await _register(client, "transita@omnixperience.dev")
    tok_b = await _register(client, "transitb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # 1. Provider status reports unconfigured external feeds honestly
    st = await client.get("/api/v1/mobility/providers/status", headers=hdr_a)
    assert st.status_code == 200
    pdata = st.json()["data"]
    assert pdata["map_renderer"]["provider"] == "MapLibre GL JS"
    assert pdata["public_transit"]["status"] == "unavailable"
    assert pdata["routing"]["status"] == "not_configured"

    # 2. Saved locations + search
    loc_res = await client.post(
        "/api/v1/mobility/locations",
        json={
            "label": "Office HQ",
            "address": "MG Road, Bengaluru",
            "latitude": 12.9756,
            "longitude": 77.6066,
        },
        headers=hdr_a,
    )
    assert loc_res.status_code == 201
    loc_id = loc_res.json()["data"]["id"]

    srch = await client.get("/api/v1/mobility/locations/search?q=Office", headers=hdr_a)
    assert srch.status_code == 200
    assert len(srch.json()["data"]["saved_matches"]) == 1
    assert srch.json()["data"]["provider_status"] == "not_configured"

    # 3. Seed wardrobe, finance budget, and OmniPlan event for cross-module route comparison
    for name, cat in [
        ("White Shirt", "Tops"),
        ("Navy Chinos", "Bottoms"),
        ("Brown Loafers", "Footwear"),
    ]:
        await client.post(
            "/api/v1/wardrobe",
            json={"name": name, "macro_category": cat, "primary_color": "Navy"},
            headers=hdr_a,
        )
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": month, "limit_minor": 400000},
        headers=hdr_a,
    )
    ev_res = await client.post(
        "/api/v1/planning/events",
        json={
            "title": "Client Architecture Review",
            "location": "MG Road",
            "starts_at": "2026-12-12T10:00:00Z",
            "ends_at": "2026-12-12T11:30:00Z",
        },
        headers=hdr_a,
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["data"]["id"]

    # 4. Route comparison with event-based departure planning
    cmp_res = await client.post(
        "/api/v1/mobility/routes/compare",
        json={
            "origin_label": "Home",
            "origin_lat": 12.9716,
            "origin_lon": 77.5946,
            "dest_label": "Office HQ",
            "dest_lat": 12.9784,
            "dest_lon": 77.6408,
            "event_id": ev_id,
        },
        headers=hdr_a,
    )
    assert cmp_res.status_code == 200
    cdata = cmp_res.json()["data"]
    routes = {r["mode"]: r for r in cdata["routes"]}
    assert routes["walk"]["data_freshness"] == "estimated"
    assert routes["walk"]["estimated_cost_minor"] == 0
    assert routes["drive"]["distance_km"] > 0
    assert routes["drive"]["estimated_cost_minor"] > 0
    assert routes["transit"]["status"] == "unavailable"
    assert routes["transit"]["data_freshness"] == "unavailable"
    assert cdata["event_plan"]["event_id"] == ev_id
    assert cdata["finance_impact"]["remaining_budget_minor"] == 400000
    assert cdata["outfit_suggestion"] is not None
    assert "Fastest available option" in cdata["op_ai_explanation"]

    # 5. Journey history CRUD
    j_res = await client.post(
        "/api/v1/mobility/journeys",
        json={
            "event_id": ev_id,
            "origin_label": "Home",
            "destination_label": "Office HQ",
            "mode": "drive",
            "duration_minutes": routes["drive"]["duration_minutes"],
            "distance_km": routes["drive"]["distance_km"],
            "estimated_cost_minor": routes["drive"]["estimated_cost_minor"],
            "data_freshness": "estimated",
            "cost_assumptions": routes["drive"]["cost_assumptions"],
        },
        headers=hdr_a,
    )
    assert j_res.status_code == 201
    j_id = j_res.json()["data"]["id"]

    j_list = await client.get("/api/v1/mobility/journeys", headers=hdr_a)
    assert j_list.status_code == 200
    assert len(j_list.json()["data"]) == 1

    # 6. Cross-user isolation (User B receives 404)
    assert (
        await client.delete(f"/api/v1/mobility/locations/{loc_id}", headers=hdr_b)
    ).status_code == 404
    assert (
        await client.delete(f"/api/v1/mobility/journeys/{j_id}", headers=hdr_b)
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/mobility/routes/compare",
            json={
                "origin_label": "X",
                "origin_lat": 12.9,
                "origin_lon": 77.5,
                "dest_label": "Y",
                "dest_lat": 12.98,
                "dest_lon": 77.64,
                "event_id": ev_id,
            },
            headers=hdr_b,
        )
    ).status_code == 404
