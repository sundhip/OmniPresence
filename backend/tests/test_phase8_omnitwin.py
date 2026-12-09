import pytest
from httpx import AsyncClient


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Twin User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_omnitwin_provenance_export_reset_and_account_deletion(client: AsyncClient):
    tok_a = await _register(client, "twina@omnixperience.dev")
    tok_b = await _register(client, "twinb@omnixperience.dev")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # Explicit domain attribute
    put_attr = await client.put(
        "/api/v1/personalization/twin/domain",
        json={
            "namespace": "travel",
            "key": "preferred_mode",
            "value_json": {"mode": "Metro"},
            "source": "explicit",
        },
        headers=hdr_a,
    )
    assert put_attr.status_code == 200
    assert put_attr.json()["data"]["value_json"]["_meta"]["source"] == "explicit"
    assert put_attr.json()["data"]["value_json"]["_meta"]["confidence"] == 1.0

    # Overview & Export contain User A's attribute, User B's overview does not
    ov_a = await client.get("/api/v1/personalization/twin/overview", headers=hdr_a)
    assert ov_a.status_code == 200
    assert len(ov_a.json()["data"]["attributes"]) == 1

    ov_b = await client.get("/api/v1/personalization/twin/overview", headers=hdr_b)
    assert ov_b.status_code == 200
    assert len(ov_b.json()["data"]["attributes"]) == 0

    exp = await client.get("/api/v1/personalization/twin/export", headers=hdr_a)
    assert exp.status_code == 200
    assert exp.json()["data"]["email"] == "twina@omnixperience.dev"
    assert len(exp.json()["data"]["attributes"]) == 1

    # Reset personalization clears attributes
    rst = await client.post("/api/v1/personalization/twin/reset", headers=hdr_a)
    assert rst.status_code == 200
    ov_after_rst = await client.get("/api/v1/personalization/twin/overview", headers=hdr_a)
    assert len(ov_after_rst.json()["data"]["attributes"]) == 0

    # Permanent account deletion revokes access
    del_me = await client.delete("/api/v1/identity/auth/me", headers=hdr_a)
    assert del_me.status_code == 200
    assert (await client.get("/api/v1/identity/auth/me", headers=hdr_a)).status_code == 401
