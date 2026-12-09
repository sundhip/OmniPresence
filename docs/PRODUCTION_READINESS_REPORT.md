# omniXperience Production Readiness Report

**Status:** **NOT READY FOR PRODUCTION LAUNCH (Hold — Actionable Blockers Listed Below)**  
**Reviewed On:** 2026-12-08  
**Branch:** `feature/omnixperience-v2`

---

## 1. Verified Test & Build Results

### Backend (`E:\OmniPresence\backend`)
- **Full `pytest -v` run (`29` collected):**
  - **25 PASSED**: All 24 v2 phase tests (`test_phase0_foundation.py` through `test_phase17_model_registry.py`) + `test_weather_service.py`.
  - **4 FAILED (Legacy v1 tests)**:
    - `tests/test_ai_gateway.py::test_ai_gateway_deterministic_fallback` (`TypeError: 'owner_id' is an invalid keyword argument for WardrobeItem`)
    - `tests/test_api.py::test_api_health_and_end_to_end` (`assert 404 == 200` on legacy v1 route)
    - `tests/test_scoring_engine.py::test_hard_filters_weather` (`TypeError: 'owner_id' is an invalid keyword argument for WardrobeItem`)
    - `tests/test_scoring_engine.py::test_soft_scoring_and_recent_use_penalty` (`TypeError: 'owner_id' is an invalid keyword argument for WardrobeItem`)
- **`ruff check app tests`:** Passed with `0` errors on all v2 modules and phase tests.
- **Alembic Migrations:** Current head `8db75058ab62` (`oppulse_preferences_fields`), cleanly applied from `alembic upgrade head`.
- **AI Benchmark Suite (`python -m benchmarks.run_benchmarks`):**
  - `intent_and_safety`: `6/6` (`100.0%`, `0.019 ms`)
  - `document_retrieval_rerank`: `2/2` (`100.0%`, `0.677 ms`)
  - `vision_deterministic`: `2/3` (`66.7%`, `24.285 ms`)
  - `transit_haversine`: `1/1` (`100.0%`, `0.015 ms`)

### Frontend (`E:\OmniPresence`)
- **`npx tsc --noEmit`:** Passed (`0` TypeScript errors).
- **`npm run build`:** Passed (`48/48` routes compiled cleanly).
  - First Load JS on dashboard routes: `634 kB – 658 kB` (`102 kB` shared).
- **`npm run lint`:** **FAILED** — `ESLint 9.39.5` threw `TypeError: nextVitals is not iterable` at `eslint.config.mjs:6`.
- **`npm audit --omit=dev`:** **FAILED (4 vulnerabilities)**:
  - `next <=16.3.0-preview.10` (**Critical**)
  - `postcss <=8.5.22` (**High**)
  - `sharp <0.35.5` (**High**)
  - `source-map-js 1.0.0 - 1.2.1` (**High**)

### Live Server & Browser E2E Verification (`http://127.0.0.1:3000` & `http://127.0.0.1:8000`)
- **HTTP Route Smoke Check:** All 17 primary frontend routes (`/`, `/login`, `/signup`, `/home`, `/assistant`, `/canvas`, `/wardrobe`, `/outfits`, `/finance`, `/calendar`, `/transit`, `/knowledge`, `/insights`, `/sync`, `/marketplace`, `/profile`, `/settings`) returned `200 OK` (`175.4 ms – 312.4 ms`).
- **API `/health`:** Returned `200 OK` with security headers (`x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`, `x-request-id`).
- **Browser Audit (`/`, `/login`, `/canvas`, `/transit`, `/insights` at 1440×900 & 375×812):**
  - `0` console errors, `0` uncaught JS exceptions, `0` failed network requests, `0` horizontal overflow at 375px & 1440px.
  - **Accessibility & UX issues observed:**
    1. Nested `<button>` inside `<a>` on `/` (creates redundant Tab stops).
    2. Missing accessible names on mobile header Search and `+` Quick Action buttons at 375px when text labels hide.
    3. Nested `<main>` landmarks on `/canvas`, `/transit`, and `/insights` inside `CommandShell`.
    4. 375px mobile bottom dock only shows 5 links with label truncation (`OmniCan...`, `OmniInsi...`), omitting `/transit` and other modules.
    5. `"Sign in required"` banner on unauthenticated dashboard routes lacks a direct Sign In link/button, and sidebar shows `"Sign Out"` while unauthenticated.

---

## 2. Security & Privacy Review Summary
- **Passed:**
  - Fail-closed JWT auth, bcrypt/hash password verification, and `validate_production_settings` rejecting insecure `JWT_SECRET_KEY`, `ALLOWED_ORIGINS=["*"]`, and `ALLOW_DEMO_SEED=True` when `ENV=production`.
  - Strict `UserScopedRepository` ownership checks returning `404` on cross-user access across all v2 modules.
  - Private object storage + magic-byte upload validation (`415` on spoofed PDF/EXE/images).
  - Prompt-injection detection & untrusted-data isolation in OmniMemory and OP AI.
  - No `.env` or `.db` files tracked in git (`git ls-files`).
- **Needs Remediation Before Launch:**
  - Upgrade `next`, `postcss`, `sharp`, and `source-map-js` to resolve the 1 critical + 3 high `npm audit` CVEs.
  - Back `omnilink_engine.py` idempotency/cancellation dicts with Redis/Valkey for multi-worker deployments.

---

## 3. Infrastructure & Deployment Architecture
- **Frontend:** Vercel (`next build`, static + SSR routes; zero GPU inference hosted on Vercel).
- **Backend API:** Independent Python/FastAPI container (Railway / Cloud Run / ECS) with `ENV=production`, strong `JWT_SECRET_KEY`, and restricted `ALLOWED_ORIGINS`.
- **Database:** Managed PostgreSQL 16 + `pgvector` extension (`DATABASE_URL=postgresql+asyncpg://...`), automated daily snapshots + point-in-time recovery (PITR).
- **Object Storage:** Private S3 / Cloudflare R2 / MinIO bucket (`STORAGE_BACKEND=s3`) with IAM least-privilege credentials.
- **Caching & Workers:** Managed Redis/Valkey (`REDIS_URL`) + Celery workers for background `OP Pulse` scheduling and heavy document/vision jobs.
- **AI Workers (Optional Hosted):** Independent GPU inference workers (`OLLAMA_BASE_URL` / vLLM `Qwen2.5-7B-Instruct`, `FASHION_CLIP_URL`) — offline deterministic fallbacks remain active if workers are offline.
- **CI/CD & Rollback:** `.github/workflows/ci.yml` runs backend (`ruff`, `alembic upgrade head`, `pytest`) and web (`tsc`, `lint`, `build`). Rollback via Vercel instant deployment revert + Alembic `downgrade -1` / DB snapshot restore.

---

## 4. Launch Blockers (Must Resolve Before Production Deploy)
1. **Fix `eslint.config.mjs` (`nextVitals is not iterable`)** so `npm run lint` passes in CI (`ci.yml`).
2. **Patch `npm audit` critical/high CVEs** (`next`, `postcss`, `sharp`, `source-map-js`).
3. **Remove or migrate the 4 failing legacy v1 pytest files** (`test_ai_gateway.py`, `test_api.py`, `test_scoring_engine.py`) so `pytest -v` exits `0` in CI (`ci.yml`).
4. **Fix WCAG 2.2 AA browser findings:** remove nested `<button>` inside `<a>` on `/`, remove nested `<main>` inside dashboard pages, add `aria-label` to icon-only mobile header buttons, and add a Sign In CTA on unauthenticated dashboard banners.
5. **Optimize dashboard JS bundle (`634–658 kB` First Load JS):** dynamically import heavy chart (`echarts`) and map (`maplibre-gl`) components with `next/dynamic` (`ssr: false`) to protect mobile LCP (`<= 2.5s`) and INP (`<= 200ms`).
