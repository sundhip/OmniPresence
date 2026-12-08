import io
import json
import pytest
from httpx import AsyncClient
from PIL import Image


def _person_png() -> bytes:
    img = Image.new("RGB", (240, 320), (32, 35, 47))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Studio User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_recommendation_constraints_manual_outfit_and_feedback(client: AsyncClient):
    tok = await _register(client, "studio_rec@omnixperience.dev")
    hdr = {"Authorization": f"Bearer {tok}"}

    # Empty wardrobe -> empty recommendations (never invents clothing)
    empty_rec = await client.post(
        "/api/v1/outfits/recommend", json={"occasion": "Casual"}, headers=hdr
    )
    assert empty_rec.status_code == 200
    assert empty_rec.json()["data"] == []

    # Create Top (available), Top2 (in_laundry), Bottom (available), Shoes (available)
    top1 = (
        await client.post(
            "/api/v1/wardrobe",
            json={"name": "White Oxford", "macro_category": "Tops", "primary_color": "White"},
            headers=hdr,
        )
    ).json()["data"]["id"]
    top_laundry = (
        await client.post(
            "/api/v1/wardrobe",
            json={"name": "Dirty Tee", "macro_category": "Tops", "primary_color": "Black"},
            headers=hdr,
        )
    ).json()["data"]["id"]
    await client.post(
        f"/api/v1/wardrobe/{top_laundry}/laundry", json={"status": "in_laundry"}, headers=hdr
    )
    bottom1 = (
        await client.post(
            "/api/v1/wardrobe",
            json={"name": "Navy Chinos", "macro_category": "Bottoms", "primary_color": "Navy"},
            headers=hdr,
        )
    ).json()["data"]["id"]
    shoes1 = (
        await client.post(
            "/api/v1/wardrobe",
            json={"name": "Leather Loafers", "macro_category": "Shoes", "primary_color": "Copper"},
            headers=hdr,
        )
    ).json()["data"]["id"]

    # Manual outfit with laundry item must fail with 409
    bad_outfit = await client.post(
        "/api/v1/outfits",
        json={"name": "Invalid", "occasion": "Casual", "item_ids": [top_laundry, bottom1]},
        headers=hdr,
    )
    assert bad_outfit.status_code == 409

    # Recommendations exclude Dirty Tee and lock White Oxford
    rec = await client.post(
        "/api/v1/outfits/recommend",
        json={"occasion": "Formal", "locked_item_ids": [top1]},
        headers=hdr,
    )
    assert rec.status_code == 200
    cands = rec.json()["data"]
    assert len(cands) >= 1
    assert top_laundry not in cands[0]["item_ids"]
    assert top1 in cands[0]["item_ids"]
    assert cands[0]["is_heuristic_score"] is True

    # Save manual outfit and record feedback
    saved = await client.post(
        "/api/v1/outfits",
        json={"name": "Office Classic", "occasion": "Formal", "item_ids": [top1, bottom1, shoes1]},
        headers=hdr,
    )
    assert saved.status_code == 201
    outfit_id = saved.json()["data"]["id"]

    fb = await client.post(
        f"/api/v1/outfits/{outfit_id}/feedback", json={"signal": "liked"}, headers=hdr
    )
    assert fb.status_code == 201


@pytest.mark.asyncio
async def test_tryon_consent_lifecycle_and_cross_user_isolation(client: AsyncClient):
    tok_a = await _register(client, "tryona@omnixperience.dev")
    tok_b = await _register(client, "tryonb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    item_id = (
        await client.post(
            "/api/v1/wardrobe",
            json={"name": "Teal Jacket", "macro_category": "Outerwear", "primary_color": "Teal"},
            headers=hdr_a,
        )
    ).json()["data"]["id"]

    # Without consent -> 403
    no_consent = await client.post(
        "/api/v1/outfits/try-on",
        files={"person_image": ("me.png", _person_png(), "image/png")},
        data={"garment_ids_json": json.dumps([item_id]), "consent_granted": "false"},
        headers=hdr_a,
    )
    assert no_consent.status_code == 403

    # With consent -> 201 + asset accessible to User A, 404 to User B
    ok = await client.post(
        "/api/v1/outfits/try-on",
        files={"person_image": ("me.png", _person_png(), "image/png")},
        data={"garment_ids_json": json.dumps([item_id]), "consent_granted": "true"},
        headers=hdr_a,
    )
    assert ok.status_code == 201
    job = ok.json()["data"]
    assert "approximation" in job["disclaimer"].lower()
    asset_id = job["result_asset_id"]

    assert (await client.get(f"/api/v1/outfits/try-on/assets/{asset_id}", headers=hdr_a)).status_code == 200
    assert (await client.get(f"/api/v1/outfits/try-on/assets/{asset_id}", headers=hdr_b)).status_code == 404
    assert (await client.delete(f"/api/v1/outfits/try-on/{job['id']}", headers=hdr_b)).status_code == 404
    assert (await client.delete(f"/api/v1/outfits/try-on/{job['id']}", headers=hdr_a)).status_code == 200
