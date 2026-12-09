import pytest
from httpx import AsyncClient

from app.services.model_registry import MODEL_REGISTRY, runtime_manager
from benchmarks.run_benchmarks import run_suite


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/identity/auth/register",
        json={"email": email, "password": "Password!123", "display_name": "Model User"},
    )
    assert res.status_code == 201
    return res.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_model_registry_runtime_controls_and_benchmarks(client: AsyncClient):
    # 1. Registry completeness & no frontend GPU hosting
    assert len(MODEL_REGISTRY) >= 6
    for entry in MODEL_REGISTRY:
        assert entry["selected_model_id"]
        assert entry["license"]
        assert entry["deterministic_fallback"]
        assert entry["grounding_policy"]

    # 2. Runtime lazy loading & bounded cache
    runtime_manager.set_cached("bench_key", {"ok": True})
    assert runtime_manager.get_cached("bench_key") == {"ok": True}

    async def _sample_op():
        return "ok"

    res_val = await runtime_manager.run_guarded("op-deterministic-v2", _sample_op)
    assert res_val == "ok"
    telem = runtime_manager.telemetry()
    assert telem["frontend_gpu_hosting"] is False
    assert "op-deterministic-v2" in telem["loaded_models"]

    # 3. Repeatable benchmark suite executes and records real metrics
    bench = run_suite()
    assert bench["suites"]["intent_and_safety"]["accuracy_pct"] == 100.0
    assert bench["suites"]["document_retrieval_rerank"]["accuracy_pct"] == 100.0

    # 4. Authenticated /models/registry endpoint vs 401 unauthenticated
    assert (await client.get("/api/v1/intelligence/models/registry")).status_code == 401
    tok = await _register(client, "modelreg@omnixperience.dev")
    reg_res = await client.get(
        "/api/v1/intelligence/models/registry",
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert reg_res.status_code == 200
    rdata = reg_res.json()["data"]
    assert rdata["runtime"]["frontend_gpu_hosting"] is False
    assert "no zero-hallucination" in rdata["uncertainty_policy"].lower() or "never claim zero hallucinations" in rdata["uncertainty_policy"].lower()
