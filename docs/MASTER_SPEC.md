# MASTER_SPEC.md — omniXperience

> **Tagline:** *One Intelligence. Infinite Experiences.*
> **Status:** Master Specification Established (Pre-Implementation Baseline)
> **Scope:** Unification and evolution of `OmniPresence` (Web Next.js 15 + FashionCLIP) and `omniXPERIENCEANDROID` (Flutter Android + FastAPI Phase 1–9 Backend) into **omniXperience**.

---

## 1. Product Vision

**omniXperience** is an interconnected personal intelligence ecosystem that understands the user's wardrobe, visual profile, preferences, finances, calendar plans, travel, shopping decisions, notes, and daily context. Rather than acting as a collection of isolated dashboards, every module communicates through a central orchestration layer (**OmniLink**) and a persistent personal digital twin (**OmniTwin**).

### Core Principles
1. **Cross-Module Intelligence:** Wardrobe choices respect weather, calendar dress codes, and transit mode; shopping decisions check wardrobe redundancy and monthly budget; reminders and daily plans adapt to readiness and habits.
2. **Explainable & Grounded:** Every score, recommendation, and financial verdict is traceable to real user records and deterministic rules.
3. **Offline-Capable & Privacy-First:** Every AI capability has a deterministic or local fallback; user data is strictly isolated per account with full export and deletion rights.
4. **Shared Web + Android Architecture:** Web (Next.js App Router) and Android (Flutter) consume the same versioned FastAPI `/api/v1` backend and bidirectional sync engine.

---

## 2. The 18 Core Ecosystem Systems

| # | System | Domain & Responsibility | Primary Existing Foundation |
| :-: | :--- | :--- | :--- |
| 1 | **OP AI** | Multimodal personal intelligence assistant (chat, vision, tool calling, confirmation protocol) | `src/lib/ai/*`, `src/components/ai/OPAIPanel.tsx`, `backend/app/api/v1/endpoints/personal_ai.py` |
| 2 | **OmniCloset** | Intelligent digital wardrobe (items, wear history, FashionCLIP tagging, color extraction) | `src/app/(dashboard)/wardrobe`, `services/fashion_clip_service`, `wardrobe.py` |
| 3 | **OmniStudio** | Outfit recommendations, weather/occasion styling, outfit planner, virtual try-on | `src/app/(dashboard)/outfits`, `src/lib/recommendationEngine.ts`, `outfits.py` |
| 4 | **OmniFinance** | Personal expense & budget intelligence, purchase necessity ("Do I Need This?") | `src/app/(dashboard)/finance`, `src/lib/financialEngine.ts`, `finance.py`, `expenses.py`, `budgets.py` |
| 5 | **OmniMarket** | Provider-abstracted shopping & purchase analysis (Local Catalog, SerpApi, Amazon, Flipkart) | `src/app/(dashboard)/marketplace`, `src/lib/marketplace/*` |
| 6 | **OmniPlan** | Calendar, semantic event understanding, tasks, readiness checklists, daily planning | `src/app/(dashboard)/calendar`, `eventUnderstandingEngine.ts`, `events.py`, `tasks.py`, `productivity.py` |
| 7 | **OmniTransit** | Multi-modal travel & mobility intelligence (departure times, cost/duration estimates) | `src/lib/transportationEngine.ts`, `src/lib/readinessEngine.ts` |
| 8 | **OmniMemory** | Personal documents, notes, study sessions, projects, and RAG knowledge retrieval | `knowledge_notes.py`, `learning.py`, `study_sessions.py`, `projects.py` |
| 9 | **OmniTwin** | Editable personal digital twin (style DNA, visual/face profile, body/fit, preferences, habits) | `src/app/(dashboard)/profile`, `visual_profile.py`, `personalization_service.py` |
| 10 | **OmniInsights** | Cross-module analytics (wardrobe utilization, spend vs. wear ROI, habit/goal trends) | `src/app/(dashboard)/home`, `scoring_engine.py`, `wellness.py`, `goals.py` |
| 11 | **OP Pulse** | Proactive intelligence, reminders, weather alerts, event-prep nudges | `src/app/(dashboard)/reminders`, `context_relevance_engine.py` |
| 12 | **OmniLink** | Cross-module reasoning, event bus, and tool-calling orchestration layer | `src/lib/ai/ToolRegistry.ts`, `personal_ai_tools.py`, `personal_context_engine.py` |
| 13 | **OmniCanvas** | Dynamically composed interactive workspaces (contextual bento cards & drag-drop studio) | Planned (built on `dnd-kit` + dynamic widget registry) |
| 14 | **OmniSync** | Bidirectional Web, Android, and Backend state & offline mutation synchronization | `omniXPERIENCEANDROID/backend/app/api/v1/endpoints/sync.py`, `mobile/lib/core/sync/` |
| 15 | **OmniAdapt** | Personalized interface density, module ordering, and adaptive intelligence | `personalization_service.py`, `OmniTwin` preferences |
| 16 | **OmniFluid** | Unified **Chromatic Fusion** visual design system across Web and Android | `src/app/globals.css`, `mobile/lib/core/theme/` (to be upgraded to Chromatic Fusion) |
| 17 | **OmniMotion** | Reusable, interruptible, reduced-motion-safe animation framework | Planned (`motion` + `gsap` + custom tokens) |
| 18 | **OmniChromatic** | Adaptive color extraction, wardrobe-palette theming, and smooth visual transitions | `src/lib/imageColorExtractor.ts`, `src/lib/colorVocabulary.ts` |

---

## 3. Phased Delivery Roadmap (Awaiting Explicit Phase Approval)

> **Rule:** Do not execute phases without explicit per-phase instruction. Each phase is a complete vertical slice.

- **Phase 0 — Unified Foundation & Security Hardening:**
  Unify the `OmniPresence` web repo with `omniXPERIENCEANDROID`'s Phase 1–9 FastAPI backend; fix P0 auth fail-open bug, hardcoded secrets, and CORS; introduce PostgreSQL + pgvector + Alembic migrations; replace web `localStorage`-only persistence with authenticated API-backed persistence + explicit isolated Demo Mode.
- **Phase 1 — OmniFluid & OmniMotion Design System:**
  Implement Chromatic Fusion Dark (default) & Light themes, Geist + Manrope typography, core OmniFluid primitives (React Aria / Radix), and OmniMotion animation framework across the shell and navigation.
- **Phase 2 — OmniTwin & OmniSync:**
  Editable Digital Twin (style, fit, visual profile, privacy controls), bidirectional `/api/v1/sync` between Web, Android, and FastAPI, plus full data export and `DELETE /api/v1/auth/me`.
- **Phase 3 — OmniCloset & OmniStudio (Core Style & Vision):**
  Productionize FashionCLIP + color extraction, wardrobe CRUD with private S3-compatible media storage, weather-aware outfit planner, and grounded virtual try-on / styling studio.
- **Phase 4 — OmniPlan, OmniTransit & OP Pulse:**
  Backend-persisted calendar events, tasks, readiness checklists, multi-modal transit calculations, and proactive SSE/WebSocket nudges.
- **Phase 5 — OmniFinance & OmniMarket:**
  Deterministic expense/budget tracking, purchase necessity engine wired to real wardrobe & budget DB state, and provider-abstracted marketplace search.
- **Phase 6 — OmniMemory, OmniInsights & OmniCanvas:**
  Personal notes/documents with pgvector RAG, Apache ECharts cross-module analytics, and dynamically composed OmniCanvas workspaces (`dnd-kit`).
- **Phase 7 — OP AI, OmniLink & OmniAdapt Hardening:**
  Unified multimodal OP AI gateway (Ollama/vLLM + Gemini + specialized models), audited tool registry, AI evaluation harness, and adaptive UI personalization.
