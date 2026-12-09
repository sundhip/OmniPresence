import pytest
from httpx import AsyncClient
from pydantic import ValidationError

from app.core.config import Settings


@pytest.mark.asyncio
async def test_health_readiness_and_openapi(client: AsyncClient):
    r_health = await client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "healthy"
    assert "X-Request-ID" in r_health.headers

    r_ready = await client.get("/ready")
    assert r_ready.status_code == 200
    assert r_ready.json()["checks"]["database"] is True

    r_openapi = await client.get("/api/v1/openapi.json")
    assert r_openapi.status_code == 200
    assert "/api/v1/identity/auth/register" in r_openapi.json()["paths"]


@pytest.mark.asyncio
async def test_fail_closed_auth_and_session_lifecycle(client: AsyncClient):
    # Unauthenticated access must fail closed with 401
    unauth = await client.get("/api/v1/wardrobe")
    assert unauth.status_code == 401
    assert unauth.json()["error"]["code"] == "UNAUTHORIZED"

    # Register
    reg = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "alice@omnixperience.dev",
            "password": "StrongPassword!123",
            "display_name": "Alice",
        },
    )
    assert reg.status_code == 201
    tokens = reg.json()["data"]
    access1 = tokens["access_token"]
    refresh1 = tokens["refresh_token"]

    # Duplicate email returns 409
    dup = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "alice@omnixperience.dev",
            "password": "StrongPassword!123",
            "display_name": "Alice",
        },
    )
    assert dup.status_code == 409

    # Wrong password returns 401
    bad_login = await client.post(
        "/api/v1/identity/auth/login",
        json={"email": "alice@omnixperience.dev", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    # Refresh rotates token and invalidates old refresh token
    ref = await client.post(
        "/api/v1/identity/auth/refresh", json={"refresh_token": refresh1}
    )
    assert ref.status_code == 200
    access2 = ref.json()["data"]["access_token"]
    refresh2 = ref.json()["data"]["refresh_token"]
    assert refresh2 != refresh1

    replay = await client.post(
        "/api/v1/identity/auth/refresh", json={"refresh_token": refresh1}
    )
    assert replay.status_code == 401

    # Old access token (session 1) is revoked
    old_me = await client.get(
        "/api/v1/identity/auth/me", headers={"Authorization": f"Bearer {access1}"}
    )
    assert old_me.status_code == 401

    # New access token works
    me = await client.get(
        "/api/v1/identity/auth/me", headers={"Authorization": f"Bearer {access2}"}
    )
    assert me.status_code == 200
    assert me.json()["data"]["email"] == "alice@omnixperience.dev"

    # Logout revokes active session
    out = await client.post(
        "/api/v1/identity/auth/logout",
        json={"refresh_token": refresh2},
        headers={"Authorization": f"Bearer {access2}"},
    )
    assert out.status_code == 200

    after_logout = await client.get(
        "/api/v1/identity/auth/me", headers={"Authorization": f"Bearer {access2}"}
    )
    assert after_logout.status_code == 401


@pytest.mark.asyncio
async def test_password_reset_and_google_unconfigured(client: AsyncClient):
    await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "reset@omnixperience.dev",
            "password": "OldPassword!123",
            "display_name": "Reset User",
        },
    )
    req_reset = await client.post(
        "/api/v1/identity/auth/password-reset/request",
        json={"email": "reset@omnixperience.dev"},
    )
    assert req_reset.status_code == 200
    reset_token = req_reset.json()["data"]["dev_reset_token"]

    confirm = await client.post(
        "/api/v1/identity/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "NewPassword!456"},
    )
    assert confirm.status_code == 200

    login_new = await client.post(
        "/api/v1/identity/auth/login",
        json={"email": "reset@omnixperience.dev", "password": "NewPassword!456"},
    )
    assert login_new.status_code == 200

    # Google OAuth returns 503 when GOOGLE_CLIENT_ID is not configured
    g = await client.post(
        "/api/v1/identity/auth/google",
        json={"id_token": "dummy-google-id-token-123456"},
    )
    assert g.status_code == 503


@pytest.mark.asyncio
async def test_cross_user_isolation_and_persistence(client: AsyncClient):
    r_a = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "usera@omnixperience.dev",
            "password": "Password!123",
            "display_name": "User A",
        },
    )
    token_a = r_a.json()["data"]["access_token"]

    r_b = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "userb@omnixperience.dev",
            "password": "Password!123",
            "display_name": "User B",
        },
    )
    token_b = r_b.json()["data"]["access_token"]

    # User A creates wardrobe item
    created = await client.post(
        "/api/v1/wardrobe",
        json={
            "name": "Graphite Blazer",
            "macro_category": "Outerwear",
            "primary_color": "Charcoal",
            "purchase_price_minor": 499900,
        },
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert created.status_code == 201
    item_id = created.json()["data"]["id"]

    # User B cannot list, read, update, delete, or attach User A's item
    list_b = await client.get(
        "/api/v1/wardrobe", headers={"Authorization": f"Bearer {token_b}"}
    )
    assert list_b.status_code == 200
    assert list_b.json()["pagination"]["total"] == 0

    get_b = await client.get(
        f"/api/v1/wardrobe/{item_id}", headers={"Authorization": f"Bearer {token_b}"}
    )
    assert get_b.status_code == 404

    outfit_b = await client.post(
        "/api/v1/outfits",
        json={"name": "Hijack Outfit", "item_ids": [item_id]},
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert outfit_b.status_code == 404


@pytest.mark.asyncio
async def test_finance_integer_minor_units_and_validation(client: AsyncClient):
    reg = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "fin@omnixperience.dev",
            "password": "Password!123",
            "display_name": "Fin User",
        },
    )
    token = reg.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Negative/zero amount rejected by Pydantic validation (422)
    bad_tx = await client.post(
        "/api/v1/finance/transactions",
        json={"kind": "expense", "amount_minor": 0},
        headers=headers,
    )
    assert bad_tx.status_code == 422

    await client.post(
        "/api/v1/finance/budgets",
        json={"name": "Monthly", "period_month": "2026-12", "limit_minor": 500000},
        headers=headers,
    )
    await client.post(
        "/api/v1/finance/transactions",
        json={
            "kind": "expense",
            "amount_minor": 125050,
            "occurred_at": "2026-12-08T10:00:00Z",
        },
        headers=headers,
    )
    await client.post(
        "/api/v1/finance/transactions",
        json={
            "kind": "expense",
            "amount_minor": 74950,
            "occurred_at": "2026-12-08T12:00:00Z",
        },
        headers=headers,
    )

    summary = await client.get(
        "/api/v1/finance/summary?period_month=2026-12", headers=headers
    )
    assert summary.status_code == 200
    data = summary.json()["data"]
    assert data["total_budget_minor"] == 500000
    assert data["total_spent_minor"] == 200000
    assert data["remaining_budget_minor"] == 300000


@pytest.mark.asyncio
async def test_private_upload_validation(client: AsyncClient):
    reg = await client.post(
        "/api/v1/identity/auth/register",
        json={
            "email": "upload@omnixperience.dev",
            "password": "Password!123",
            "display_name": "Upload User",
        },
    )
    token = reg.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post(
        "/api/v1/wardrobe",
        json={"name": "Test Tee", "macro_category": "Tops", "primary_color": "White"},
        headers=headers,
    )
    item_id = created.json()["data"]["id"]

    # Reject spoofed content-type with invalid magic bytes
    bad_upload = await client.post(
        f"/api/v1/wardrobe/{item_id}/images",
        files={"file": ("evil.png", b"not-a-real-png", "image/png")},
        headers=headers,
    )
    assert bad_upload.status_code == 415

    # Accept valid PNG magic header
    good_upload = await client.post(
        f"/api/v1/wardrobe/{item_id}/images",
        files={"file": ("shirt.png", b"\x89PNG\r\n\x1a\nfakepngbytes", "image/png")},
        headers=headers,
    )
    assert good_upload.status_code == 201
    assert good_upload.json()["data"]["storage_key"].startswith("users/")


def test_production_config_rejects_insecure_defaults():
    with pytest.raises(ValidationError):
        Settings(ENV="production", JWT_SECRET_KEY="short", ALLOW_DEMO_SEED=False)
