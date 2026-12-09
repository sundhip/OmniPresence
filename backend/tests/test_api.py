import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_api_health_and_end_to_end(client: AsyncClient):
    res = await client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"

    test_email = f"alex.chen.{uuid.uuid4().hex[:6]}@omnipresence.ai"
    reg_res = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": test_email,
            "password": "SecurePassword123!",
            "display_name": "Alex Chen",
        },
    )
    assert reg_res.status_code == 201
    token = reg_res.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    w_res = await client.post(
        "/api/v1/wardrobe",
        headers=headers,
        json={
            "name": "Classic White Oxford Shirt",
            "macro_category": "Tops",
            "primary_color": "White",
        },
    )
    assert w_res.status_code == 201
    assert w_res.json()["data"]["name"] == "Classic White Oxford Shirt"
