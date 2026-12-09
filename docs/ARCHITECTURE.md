# ARCHITECTURE.md — omniXperience System Architecture

## 1. Architectural Strategy: Modular Monolith + Inference Workers

omniXperience adopts a **modular monolith** backend in Python FastAPI paired with independently deployable **AI inference workers** (FashionCLIP, Embeddings/RAG, LLM Gateway), serving two first-class clients:
1. **Web Client (`src/`):** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, TanStack Query, Zustand, React Aria / Radix, Motion + GSAP, Apache ECharts, dnd-kit.
2. **Android Client (`mobile/`):** Flutter (BLoC, GoRouter, Dio, FlutterSecureStorage, local SQLite cache + offline mutation queue).

### Key Consolidation Decision (Web + Android)
Currently, `E:\OmniPresence` stores user state in browser `localStorage` (`src/lib/storage.ts`) and Next.js Route Handlers (`src/app/api/v1/*`), while `E:\omniXPERIENCEANDROID\backend` implements 23 FastAPI router modules across Phases 1–9.
**Target Architecture:**
- **Single Source of Truth:** FastAPI (`backend/app`) becomes the canonical API and persistence layer for **both** Web and Android.
- **Next.js Role:** UI rendering, SSR/RSC shell, BFF/proxy routes (where needed for server-side secrets like SerpApi/Amazon/Flipkart), and static asset delivery.
- **Zero Duplicate Business Logic:** Core scoring, financial verdicts, event readiness, and AI tool execution live in Python `backend/app/services/` and are exposed via `/api/v1/*`.

---

## 2. High-Level Topology

```
┌───────────────────────────┐       ┌───────────────────────────┐
│   Web App (Next.js 15)    │       │  Android App (Flutter)    │
│  OmniFluid + OmniMotion   │       │  Material/OmniFluid Theme │
│  TanStack Query + Zustand │       │  BLoC + Local SQLite Sync │
└─────────────┬─────────────┘       └─────────────┬─────────────┘
              │ HTTPS / REST + SSE                │ HTTPS / REST + Sync
              └─────────────────┬─────────────────┘
                                ▼
              ┌───────────────────────────────────┐
              │   FastAPI Modular Monolith        │
              │   /api/v1/* (Auth, Twin, Closet,  │
              │   Studio, Finance, Plan, Memory,  │
              │   Market, Transit, Pulse, AI)     │
              │   OmniLink Orchestrator + Tools   │
              └───────┬───────────────┬───────────┘
                      │               │
        ┌─────────────▼───┐       ┌───▼───────────────────┐
        │  PostgreSQL 16  │       │  Valkey / Redis       │
        │  + pgvector     │       │  (Cache, Rate Limit,  │
        │  (Alembic)      │       │   Celery Broker)      │
        └─────────────────┘       └───────────┬───────────┘
                                              │
        ┌─────────────────┐       ┌───────────▼───────────┐
        │ S3-Compatible   │       │  Inference Workers    │
        │ Object Storage  │       │  - FashionCLIP (PyTorch)
        │ (Private Media) │       │  - Face/Landmarker    │
        └─────────────────┘       │  - Ollama / vLLM /    │
                                  │    Gemini Gateway     │
                                  └───────────────────────┘
```

---

## 3. Backend Module Boundaries (`backend/app/`)

| Module Group | Routers | Core Services |
| :--- | :--- | :--- |
| **Identity & Twin** | `auth`, `profile`, `visual_profile` | `security`, `personalization_service`, `face_analysis_service` |
| **Closet & Studio** | `wardrobe`, `outfits`, `wear_events`, `recommendations`, `weather` | `clothing_ai_service`, `vision_service`, `scoring_engine`, `weather_service` |
| **Plan & Transit** | `events`, `tasks`, `productivity`, `transit` *(new)* | `productivity_service`, `event_understanding`, `transportation_service` |
| **Finance & Market** | `expenses`, `budgets`, `finance`, `marketplace` *(new)* | `financial_service`, `marketplace_aggregator` |
| **Memory & Wellness** | `knowledge_notes`, `learning`, `goals`, `study_sessions`, `projects`, `habits`, `wellness` | `learning_intelligence_service`, `goal_planning_service`, `wellness_service`, `rag_service` *(new)* |
| **Intelligence & Sync** | `personal_ai`, `pulse` *(new)*, `sync` | `ai_gateway`, `personal_ai_tools`, `personal_context_engine`, `context_relevance_engine`, `sync_service` |

---

## 4. Real-Time & Background Processing

- **SSE (`/api/v1/personal-ai/stream`, `/api/v1/pulse/stream`):** Streams real backend AI reasoning states (`analyzing_context`, `calling_tool`, `synthesizing`) and proactive OP Pulse alerts.
- **Background Jobs (Celery + Valkey):** Image embedding generation (FashionCLIP), RAG document chunking/indexing, scheduled weather/event readiness checks, and marketplace catalog refresh.
- **Deterministic Offline Fallback:** When external APIs (Gemini, OpenWeatherMap, SerpApi) or local LLM workers (Ollama/vLLM) are unavailable, services degrade gracefully to deterministic engines and local SQLite/PostgreSQL data.
