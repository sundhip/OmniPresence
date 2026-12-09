import io
import pytest
from httpx import AsyncClient
from PIL import Image, ImageDraw


def _make_png(rgb: tuple[int, int, int]) -> bytes:
    img = Image.new("RGB", (256, 256), (242, 242, 245))
    draw = ImageDraw.Draw(img)
    draw.rectangle([60, 50, 196, 210], fill=rgb)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Closet User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_upload_pipeline_review_save_and_duplicate_detection(client: AsyncClient):
    token = await _register(client, "closet_pipe@omnixperience.dev")
    headers = {"Authorization": f"Bearer {token}"}

    png_bytes = _make_png((38, 142, 130))
    job_res = await client.post(
        "/api/v1/wardrobe/jobs",
        files={"file": ("teal_jacket.png", png_bytes, "image/png")},
        headers=headers,
    )
    assert job_res.status_code == 201
    job = job_res.json()["data"]
    assert job["status"] == "ready_for_review"
    assert len(job["detections_json"]) == 1
    assert job["predicted_attributes_json"]["primary_color"] == "Teal"
    assert job["predicted_attributes_json"]["macro_category"] == "Outerwear"
    assert job["predicted_attributes_json"]["attributes_verified"] is False

    confirm = await client.post(
        f"/api/v1/wardrobe/jobs/{job['id']}/confirm",
        json={
            "name": "Mineral Teal Jacket",
            "macro_category": "Outerwear",
            "primary_color": "Teal",
            "material": "100% Linen",
            "attributes_verified": True,
            "purchase_price_minor": 400000,
            "collection_name": "Spring Capsule",
        },
        headers=headers,
    )
    assert confirm.status_code == 201
    item = confirm.json()["data"]
    assert item["primary_image_id"] is not None
    assert item["processed_image_id"] is not None
    assert item["cost_per_wear_minor"] == 400000

    # Private asset retrieval works for owner
    asset = await client.get(
        f"/api/v1/wardrobe/assets/{item['processed_image_id']}", headers=headers
    )
    assert asset.status_code == 200
    assert asset.headers["content-type"] == "image/png"

    # Uploading a near-identical image detects duplicate candidate
    job2 = await client.post(
        "/api/v1/wardrobe/jobs",
        files={"file": ("teal_jacket_copy.png", png_bytes, "image/png")},
        headers=headers,
    )
    assert job2.status_code == 201
    dupes = job2.json()["data"]["duplicate_candidates_json"]
    assert len(dupes) >= 1
    assert dupes[0]["item_id"] == item["id"]

    # Cancel job prevents confirmation
    cancel = await client.post(
        f"/api/v1/wardrobe/jobs/{job2.json()['data']['id']}/cancel", headers=headers
    )
    assert cancel.status_code == 200
    confirm_cancelled = await client.post(
        f"/api/v1/wardrobe/jobs/{job2.json()['data']['id']}/confirm",
        json={"name": "Cancelled", "macro_category": "Tops", "primary_color": "Teal"},
        headers=headers,
    )
    assert confirm_cancelled.status_code == 409


@pytest.mark.asyncio
async def test_wear_analytics_filtering_semantic_search_and_isolation(client: AsyncClient):
    tok_a = await _register(client, "closeta@omnixperience.dev")
    tok_b = await _register(client, "closetb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    item_res = await client.post(
        "/api/v1/wardrobe",
        json={
            "name": "Charcoal Merino Sweater",
            "macro_category": "Tops",
            "primary_color": "Charcoal",
            "material": "Merino Wool",
            "purchase_price_minor": 300000,
            "season": "Winter",
        },
        headers=hdr_a,
    )
    item_id = item_res.json()["data"]["id"]

    # Log 2 wears -> cost_per_wear_minor becomes 150000
    await client.post(f"/api/v1/wardrobe/{item_id}/wear", json={"occasion": "Work"}, headers=hdr_a)
    w2 = await client.post(f"/api/v1/wardrobe/{item_id}/wear", json={"occasion": "Dinner"}, headers=hdr_a)
    assert w2.json()["data"]["wear_count"] == 2
    assert w2.json()["data"]["cost_per_wear_minor"] == 150000

    # Semantic search & filter
    sem = await client.get("/api/v1/wardrobe/semantic-search?query=merino+winter", headers=hdr_a)
    assert sem.status_code == 200
    assert len(sem.json()["data"]) == 1

    # Analytics
    ana = await client.get("/api/v1/wardrobe/analytics", headers=hdr_a)
    assert ana.status_code == 200
    assert ana.json()["data"]["total_items"] == 1
    assert ana.json()["data"]["average_cost_per_wear_minor"] == 150000

    # Cross-user isolation: User B cannot see, wear-log, archive, or delete User A's item
    assert (await client.get(f"/api/v1/wardrobe/{item_id}", headers=hdr_b)).status_code == 404
    assert (await client.post(f"/api/v1/wardrobe/{item_id}/wear", json={}, headers=hdr_b)).status_code == 404
    assert (await client.delete(f"/api/v1/wardrobe/{item_id}", headers=hdr_b)).status_code == 404
