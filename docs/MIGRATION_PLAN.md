# MIGRATION_PLAN.md — Convergence & Redevelopment Plan

> **Branch:** `feature/omnixperience-v2`
> **Goal:** Converge `OmniPresence` (Web) and `omniXPERIENCEANDROID` (Phase 1–9 FastAPI + Flutter) into one unified **omniXperience** platform without breaking working features.

---

## 1. Strategic Convergence Steps

1. **Backend Consolidation (Phase 0):**
   - Port `E:\omniXPERIENCEANDROID\backend` (Phases 1–9 routers, models, services, MediaPipe models, and 13 test suites) into `E:\OmniPresence\backend`.
   - Fix P0 security flaws (`security.py` fail-open `"user_default_001"`, hardcoded secrets, wildcard CORS).
   - Move `services/fashion_clip_service` from port `8000` to `8001` so FastAPI owns `:8000`.
   - Introduce Alembic migrations and PostgreSQL + `pgvector` support while keeping `aiosqlite` for fast local/CI tests.
   - Fix `eslint.config.mjs` ESM import so `npm run lint` passes, and fix the `/` `layout.js:215` hydration `SyntaxError`.

2. **Frontend State & Design Migration (Phases 1–2):**
   - Replace `src/lib/storage.ts` `localStorage` persistence with **TanStack Query + FastAPI `/api/v1/*`**; isolate Demo Mode behind an explicit `DEMO_MODE` banner/flag.
   - Install **OmniFluid (Chromatic Fusion)** tokens (`Obsidian #11131B` default dark, `Pearl #F4F3FA` light, `Geist` + `Manrope`) and **OmniMotion** (`motion` + `gsap`).
   - Fix `/assistant` sticky header occlusion, `/wardrobe` mobile tablist clipping, and `/profile` save confirmation.

3. **Domain Vertical Slices (Phases 3–7):**
   - **Phase 3:** OmniCloset (private S3-compatible uploads, FashionCLIP `:8001`) + OmniStudio (unified scoring + virtual try-on).
   - **Phase 4:** OmniPlan + OmniTransit (port `transportationEngine.ts` to FastAPI) + OP Pulse SSE stream.
   - **Phase 5:** OmniFinance (unify `/home` & `/finance` budget source of truth) + OmniMarket (port `MarketplaceAggregator` to FastAPI, fix broken Unsplash URLs and `amazonin.com` typo).
   - **Phase 6:** OmniMemory (Web UI + `pgvector` RAG) + OmniInsights (Apache ECharts) + OmniCanvas (`dnd-kit`).
   - **Phase 7:** OP AI & OmniLink (Ollama/vLLM + Gemini gateway, SSE real states, AI evaluation suite) + OmniAdapt.

---

## 2. Rollback & Safety Guardrails

- All redevelopment happens on `feature/omnixperience-v2`; `main` remains untouched until phase gates pass.
- No destructive DB migrations or user data deletions without explicit approval.
- Every phase ends with passing `tsc --noEmit`, `npm run lint`, `npm run build`, `pytest`, and browser verification.
