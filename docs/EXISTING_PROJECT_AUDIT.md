# EXISTING_PROJECT_AUDIT.md — Comprehensive Engineering Audit

> **Audit Date:** 2026-12-08
> **Branch:** `feature/omnixperience-v2` (branched from `main` at `d35b6a1`)
> **Repositories Audited:**
> - Web Monorepo: `E:\OmniPresence` (`d35b6a1`)
> - Android / Phase 1–9 Backend Repo: `E:\omniXPERIENCEANDROID` (`de35b5e`)

---

## 1. Verified Build, Static Check & Runtime Results

| Check | Target | Result | Verified Details |
| :--- | :--- | :--- | :--- |
| `npm ci --no-audit --no-fund` | `E:\OmniPresence` | **PASS** | 389 packages installed in 11s |
| `npx tsc --noEmit` | `E:\OmniPresence` | **PASS** (`exit 0`) | Zero TypeScript compile errors |
| `npm run lint` | `E:\OmniPresence` | **FAIL** (`exit 2`) | `ERR_MODULE_NOT_FOUND`: `eslint.config.mjs` imports `eslint-config-next/core-web-vitals` without `.js` under ESLint `9.39.5` |
| `npm run build` | `E:\OmniPresence` | **PASS** (`exit 0`) | Next.js `15.5.25` built 32/32 static/dynamic routes cleanly |
| `python -m pytest` | `backend/` (both repos) | **NOT RUN** | Active Python (`E:\OpenJarvis\.venv\Scripts\python.exe`) lacks `pytest`; isolated backend venv not yet created |
| `flutter analyze` / `flutter test` | `mobile/` | **NOT RUN** | `flutter` CLI not available on PATH in this environment |
| Live Dev Server (`http://localhost:3000`) | `E:\OmniPresence` | **RUN & INSPECTED** | 12 routes inspected at `1440px` desktop and `390px` mobile |

---

## 2. Verified Findings (Directly Observed in Code & Browser)

### 2.1 Existing Implemented Features
- **Web (`E:\OmniPresence`):**
  - 12+ Next.js App Router pages (`/`, `/login`, `/signup`, `/onboarding`, `/home`, `/wardrobe`, `/wardrobe/[id]`, `/outfits`, `/outfits/[id]`, `/outfits/new`, `/marketplace`, `/finance`, `/calendar`, `/calendar/[id]`, `/assistant`, `/profile`, `/reminders`, `/settings`).
  - 13 Next.js API route handlers under `src/app/api/v1/*`.
  - Deterministic engines: `financialEngine.ts`, `transportationEngine.ts`, `readinessEngine.ts`, `eventUnderstandingEngine.ts`, `recommendationEngine.ts`, `fashionSearchParser.ts`, `imageColorExtractor.ts`, `appearanceAnalyzer.ts`.
  - Marketplace provider architecture (`MarketplaceAggregator.ts`) with Local Catalog (400+ curated items), `SerpApiProvider`, `AmazonCreatorsProvider` / `AmazonMarketplaceProvider`, and `FlipkartAffiliateProvider` / `FlipkartMarketplaceProvider`.
  - `services/fashion_clip_service/app.py`: FastAPI FashionCLIP zero-shot classifier (`EMaghakyan/fashion-clip` / `openai/clip-vit-base-patch32`).
- **Android + Backend (`E:\omniXPERIENCEANDROID`):**
  - FastAPI Phase 1–9 backend (`23` endpoint routers under `backend/app/api/v1/endpoints/*`, `12` SQLAlchemy model files, `18` service modules, `13` pytest files, MediaPipe `blaze_face_short_range.tflite` & `face_landmarker.task`).
  - Flutter Android app (`mobile/lib/features/*`) with BLoC state management across Auth, Onboarding, Profile/Visual Profile, Wardrobe, Outfit Planner, Recommendations, Productivity (Calendar/Tasks/Today), Money (Expenses/Budgets), Wellness (Habits/Routines), Learning (Goals/Notes/Study Sessions), and Personal AI (`AskOmniView`).

### 2.2 Partially Implemented Features
- **Web Persistence & APIs:** `src/app/api/v1/wardrobe/route.ts` returns hardcoded `INITIAL_WARDROBE_ITEMS` on `GET` and echoes a fake timestamped object on `POST` without DB persistence. Actual state lives in browser `localStorage` (`src/lib/storage.ts`).
- **Web AI Assistant (`/assistant`):** Client-side query `"What should I wear today?"` uses local rule-based `AssistantEngine` without calling `/api/v1/assistant/chat`.
- **Android Sync (`mobile/lib/core/sync/sync_engine.dart`):** `_pendingQueue` is in-memory only (lost on app kill) and hardcodes `last_synced_version: 1`.
- **Marketplace Live Providers:** `GET /api/v1/marketplace/providers/test` reports Amazon PA-API 5.0 and Flipkart Affiliate API as `not_configured`.

### 2.3 Missing Features (Target Ecosystem Gaps)
- **OmniCanvas:** Dynamic `dnd-kit` bento workspace does not exist on Web or Android.
- **OmniMemory Web UI & `pgvector` RAG:** Backend has `knowledge_notes.py` / `learning.py` / `projects.py`, but Web has no UI and backend lacks `pgvector` semantic indexing.
- **OmniMotion:** No unified Motion + GSAP framework; Web relies on ad-hoc CSS transitions.
- **OmniInsights:** No cross-module Apache ECharts analytics.
- **OP Pulse:** No real-time SSE/WebSocket proactive alert stream.
- **Virtual Try-On (OmniStudio):** Not implemented.
- **OmniMarket & OmniTransit in FastAPI:** Exist only in Web TypeScript (`src/lib/`), missing from FastAPI `/api/v1` and Android.

### 2.4 Broken Interactions & Dead Buttons (Browser-Verified)
1. **Landing Page (`/`):** `Uncaught SyntaxError: Invalid or unexpected token` in `_next/static/chunks/app/layout.js:215` breaks React hydration — `Instant Demo` and `Toggle theme` buttons do nothing.
2. **Profile Page (`/profile`):** Clicking `"Save All Profile Preferences"` fires no `/api/` request and renders no confirmation feedback in the DOM.
3. **Marketplace Initial Load (`/marketplace`):** Double-fetch aborts the first `POST /api/v1/marketplace/search` (`net::ERR_ABORTED`); external Unsplash image `photo-1625910513413-5b87dc3b4f65` fails with `net::ERR_BLOCKED_BY_ORB`.

### 2.5 Hardcoded Data & Simulated Responses
- **Web Auth (`src/services/authService.ts`):** `signIn` ignores `password`, auto-creates accounts for unknown emails, and `demoSignIn` mixes `INITIAL_USER` (`Alex Mercer`) into `localStorage`.
- **Finance vs. Home Mismatch:** `/home` shows `Remaining Budget ₹1,200 Of ₹5,000`, while `/finance` shows `₹0 spent of ₹0` and Smart Purchase Evaluator falls back to a hardcoded `₹15,000` monthly allowance (`Remaining After Purchase ₹11,000`).
- **Location Mismatch:** `/home` weather shows `28°C` Bengaluru, while `/calendar` demo events are in Chennai (`Nungambakkam Grand Hall`, `TCS Siruseri Campus`).
- **Wardrobe & Marketplace Catalog Quality:** Demo wardrobe item photos mismatch titles/colors (e.g., *Sage Green Linen Utility Overshirt* shows a blue shirt); synthetic marketplace catalog has brand/retailer mismatches (e.g., Levi's on Manyavar) and a typo URL (`https://www.amazonin.com/...`).

### 2.6 Database, Auth & Security Vulnerabilities
- **P0 — Fail-Open JWT Auth (`E:\omniXPERIENCEANDROID\backend\app\core\security.py:38-49`):** `get_current_user_id` returns `"user_default_001"` when credentials are missing or `JWTError` occurs, allowing unauthenticated access to user-scoped endpoints.
- **P0 — Hardcoded Secrets & Wildcard CORS (`backend/app/core/config.py:14-28`):** Default `SECRET_KEY`, `SUPABASE_JWT_SECRET`, and `BACKEND_CORS_ORIGINS = ["*"]` with `allow_credentials=True`.
- **P0 — Web Auth Bypass:** `src/services/authService.ts` performs no password verification and has no server-side session.
- **P1 — Schema Migration Risk:** `backend/app/models/database.py` uses startup `ALTER TABLE` loops instead of Alembic versioned migrations.
- **P1 — Port Collision:** Both `backend/app/main.py` and `services/fashion_clip_service/app.py` default to port `8000`.

### 2.7 Duplicate Logic & Split-Brain Architecture
- `E:\OmniPresence\backend` (Phase 1) vs. `E:\omniXPERIENCEANDROID\backend` (Phases 1–9).
- Scoring, financial, weather, and AI gateway logic duplicated in TypeScript (`src/lib/*.ts`) and Python (`backend/app/services/*.py`).

### 2.8 UI, Responsiveness & Accessibility Problems (Browser-Verified)
- **Sticky Header Occlusion (`/assistant`):** Sticky top header overlaps `OP AI Personal Intelligence` heading and `Clear Chat` button.
- **Slow Fade-In Flash:** `/outfits`, `/marketplace`, `/reminders`, and `/home` (`390px`) briefly show `"0 cataloged pieces"` / faint content during initial fade-in.
- **Wardrobe Controls:** `"Recently Added"` sort select text is vertically misaligned near the top border; `"Accessories"` pill clips on outfit cards.
- **Mobile `390px` Issues:**
  - `/home` bottom nav fits 7 items (omitting Reminders, Finance & Goals, Settings), and bottom-left `Home` link is occluded by Next.js DevTools `"N"` badge in dev.
  - `/wardrobe` horizontal category `tablist` overflows to `x=719px` and clips `"Dresses 0"` at the right edge.
- **Contrast & Semantics:** `/login` has low-contrast grey text on dark card; `globals.css` uses legacy `#6657D9` / `#0B0812` palette rather than Chromatic Fusion; `layout.tsx` does not load `Geist` or `Manrope`.
- **Copy Typo:** `/assistant` outputs `"(No rain expected rain probability)"`.

### 2.9 AI Limitations
- `src/lib/ai/AIConfig.ts` references unverified model names (`gemma-4`, `gemma-4-26b-a4b`, `embedding-gemma`).
- `backend/app/services/ai_gateway.py:70` has an encoding bug (`in {temp}?C`).
- No `pgvector` RAG pipeline or SSE streaming of real backend AI states.

### 2.10 Dependencies Requiring Replacement or Upgrading
- `eslint-config-next` / `eslint.config.mjs`: Fix ESM import path (`.js`) or upgrade so `npm run lint` passes under ESLint 9.
- Backend `requirements.txt`: Add `alembic`, `pgvector`, `redis`/`valkey`, `celery`, `boto3` (S3-compatible storage), `python-magic` / Pillow upload validation, and `ruff`.
- Frontend `package.json`: Add `@tanstack/react-query`, `zustand`, `@radix-ui/*` (or `react-aria-components`), `motion`, `gsap`, `echarts`, `@dnd-kit/core`, `zod`.

---

## 3. Assumptions & Unavailable Information

- **Unavailable (Not Run in This Environment):**
  - `pytest` execution on `E:\OmniPresence\backend` and `E:\omniXPERIENCEANDROID\backend` (no `pytest` installed in active Python environment).
  - `flutter analyze` / `flutter test` on `E:\omniXPERIENCEANDROID\mobile` (`flutter` not on PATH).
  - Live `services/fashion_clip_service` inference latency/accuracy (service not started during audit).
  - Production Vercel / Railway environment variables (`GEMINI_API_KEY`, `SERPAPI_KEY`, `AMAZON_*`, `FLIPKART_*`, `SUPABASE_*`).
- **Assumptions:**
  - `E:\omniXPERIENCEANDROID\backend` (Phases 1–9) is the intended baseline to merge into `E:\OmniPresence\backend` rather than re-implementing Phases 2–9 from scratch.
  - PostgreSQL + `pgvector` and Valkey/Redis will be available via Docker Compose for local development and managed services in production.

---

## 4. Measurable Acceptance Criteria for All Phases

| Phase | Measurable Acceptance Criteria |
| :--- | :--- |
| **Phase 0: Foundation & Security** | `0` fail-open auth paths (`401` on missing/invalid JWT in 100% of protected routes); `npm run lint`, `tsc --noEmit`, `npm run build`, and `pytest` all exit `0`; Alembic migrates cleanly on PostgreSQL + SQLite; FastAPI (`:8000`) & FashionCLIP (`:8001`) run concurrently without port conflict; Landing `/` has `0` JS syntax/hydration errors. |
| **Phase 1: OmniFluid & OmniMotion** | Chromatic Fusion Dark (default) & Light themes active with exact 9-color palette; `Geist` + `Manrope` loaded; WCAG 2.2 AA contrast (`>= 4.5:1` body, `>= 3:1` UI); `0` horizontal overflow at `360px`, `390px`, `1440px`, `1920px`; `/assistant` header overlap fixed; `prefers-reduced-motion` verified. |
| **Phase 2: OmniTwin & OmniSync** | Web & Android read/write the same FastAPI `/profile`, `/profile/visual-profile`, and `/sync/batch` endpoints; `DELETE /api/v1/auth/me` and `GET /api/v1/auth/export` pass integration tests; Android `SyncEngine` persists queue across app restart. |
| **Phase 3: OmniCloset & OmniStudio** | Zero `localStorage` wardrobe persistence in authenticated mode; private S3-compatible upload with magic-byte & size validation (`<= 10 MB`); FashionCLIP tags + color extraction persisted; weather-aware outfit scoring passes deterministic unit tests. |
| **Phase 4: OmniPlan, OmniTransit & OP Pulse** | Calendar events, tasks, readiness checklists, and transit plans persisted in DB; `/home` & `/calendar` share unified location/weather; SSE `/pulse/stream` delivers real proactive alerts with `0` fabricated data. |
| **Phase 5: OmniFinance & OmniMarket** | `/home` and `/finance` display identical DB-backed budget totals; Purchase Evaluator uses real user budget + wardrobe items; `/marketplace` has `0` aborted initial requests, `0` broken images (`ERR_BLOCKED_BY_ORB`), and valid retailer URLs. |
| **Phase 6: OmniMemory, OmniInsights & OmniCanvas** | Notes/docs indexed in `pgvector` with semantic search `< 300ms` p95; Apache ECharts cross-module insights render in Dark/Light themes; OmniCanvas `dnd-kit` layout persists per user. |
| **Phase 7: OP AI, OmniLink & OmniAdapt** | Tool calls 100% Pydantic-validated & allowlisted; write-actions require confirmation; SSE streams real backend states; offline deterministic fallback passes 100% of acceptance tests with `GEMINI_API_KEY` unset. |
