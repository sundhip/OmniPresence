# FEATURE_PARITY_MATRIX.md — Web vs. Android vs. omniXperience Target

> **Legend (Action Categories):**
> - `preserve` — Working well; keep core logic/UX with minimal refactoring.
> - `improve` — Works partially or has UI/data/perf bugs; fix and harden.
> - `migrate` — Exists on one platform/storage; move to unified FastAPI + DB.
> - `replace` — Broken, insecure, or placeholder; replace with production implementation.
> - `implement` — Missing across platforms; build new vertical slice.

---

| Ecosystem System / Capability | Existing Web (`OmniPresence`) | Existing Android (`omniXPERIENCEANDROID`) | Target `omniXperience` | Category |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication & Sessions** | `localStorage` auto-register, ignores password | FastAPI JWT + `FlutterSecureStorage` (P0 fail-open bug in `security.py`) | Strict JWT/HttpOnly cookie auth, `401` fail-closed, refresh + export/delete | `replace` (Web) / `improve` (Backend) |
| **Landing & Onboarding** | `/` has `layout.js` `SyntaxError` breaking hydration; `/onboarding` local | 4-step Flutter onboarding persisted in `SecureStorage` / `/profile` | Clean SSR/hydrated landing + unified OmniTwin onboarding | `improve` |
| **OmniFluid Design System** | Legacy `#6657D9` / `#0B0812` palette; no Geist/Manrope | Legacy `app_colors.dart` | **Chromatic Fusion** Dark (default) & Light, Geist + Manrope, 12–18px radii | `replace` (Tokens) |
| **OmniMotion Framework** | Ad-hoc CSS fade-ins (causes faint flash) | Basic Flutter animations | Reusable Motion + GSAP framework, reduced-motion & state-driven AI | `implement` |
| **OP AI Assistant** | 4-layer `AssistantEngine` + `ToolRegistry.ts` (client-only chat) | `personal_ai.py` + `AskOmniView` | Unified FastAPI OP AI + SSE real states + allowlisted tools + confirmation | `migrate` & `improve` |
| **OmniCloset (Wardrobe)** | UI + `localStorage` + `FashionCLIP` service (`:8000` conflict) | `wardrobe.py` + Flutter CRUD + camera/gallery | FastAPI + PostgreSQL/`pgvector` + private S3 uploads + FashionCLIP (`:8001`) | `migrate` & `improve` |
| **OmniStudio (Outfits & Try-On)** | Rule-based `OutfitPlanner` + `recommendationEngine.ts` | `outfits.py` + `recommendations.py` + `scoring_engine.py` | Unified Python scoring engine + weather/event studio + virtual try-on | `migrate` & `implement` |
| **OmniFinance** | `financialEngine.ts` + `localStorage` (budget mismatch bug) | `expenses.py` + `budgets.py` + `finance.py` + Money UI | Unified DB-backed finance + deterministic "Do I Need This?" | `migrate` & `improve` |
| **OmniMarket** | 400+ local catalog + SerpApi/Amazon/Flipkart (`MarketAggregator`) | Missing | Port aggregator into FastAPI `/marketplace/*` + clean URLs/images | `preserve` & `migrate` |
| **OmniPlan (Calendar & Tasks)** | `eventUnderstandingEngine.ts` + `readinessEngine.ts` + `localStorage` | `events.py` + `tasks.py` + `productivity.py` + Productivity UI | Unified FastAPI calendar/tasks + Google Calendar OAuth + readiness | `migrate` & `improve` |
| **OmniTransit** | `transportationEngine.ts` deterministic calculator | Missing | Expose `/api/v1/transit/plan` in FastAPI for Web & Android | `preserve` & `migrate` |
| **OmniMemory (Notes & Learning)** | Missing | `knowledge_notes.py`, `learning.py`, `goals.py`, `study_sessions.py`, `projects.py` | Web UI + `pgvector` RAG semantic search over notes/docs | `implement` (Web/RAG) |
| **OmniTwin (Digital Twin)** | `/profile` (`Save` button broken) + `appearanceAnalyzer.ts` | `profile.py` + `visual_profile.py` + MediaPipe `.tflite`/`.task` | Unified editable Digital Twin + consent toggles + visual profile | `improve` & `migrate` |
| **OmniInsights** | Basic `/home` summary cards | Domain-level metrics | Cross-module Apache ECharts analytics | `implement` |
| **OP Pulse** | Static `/reminders` in `localStorage` | `context_relevance_engine.py` | Proactive SSE/push reminders & readiness nudges | `improve` & `implement` |
| **OmniCanvas** | Missing | Missing | Dynamic `dnd-kit` contextual bento workspace | `implement` |
| **OmniSync** | Missing | `sync.py` + in-memory `SyncEngine` | Persistent offline queue + delta sync for Android & Web | `improve` & `implement` |
| **OmniChromatic & OmniAdapt** | `imageColorExtractor.ts` / `colorVocabulary.ts` | `personalization_service.py` | Adaptive wardrobe-palette wash & personalized layout density | `preserve` & `implement` |
