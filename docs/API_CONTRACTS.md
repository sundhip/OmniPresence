# API_CONTRACTS.md — Unified `/api/v1` Contracts

> **Base Path:** `/api/v1` (FastAPI Modular Monolith)
> **Auth:** `Authorization: Bearer <JWT>` (Web also supports `HttpOnly` secure cookie session via Next.js BFF).
> **Validation:** Pydantic v2 request/response schemas on backend + Zod schemas on Web frontend + typed Dart models on Android.

---

## 1. Standard Response & Error Envelope

All endpoints return JSON with standard HTTP status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `422`, `429`, `500`).

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication credentials were missing or invalid.",
    "request_id": "req_01J..."
  }
}
```

---

## 2. Endpoint Surface (Consolidated from `OmniPresence` + `omniXPERIENCEANDROID`)

| Domain | Existing FastAPI Endpoints | Planned / Unified Additions |
| :--- | :--- | :--- |
| **Auth & Account** | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `DELETE /auth/me` | `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/export` (full JSON/ZIP data export) |
| **OmniTwin (Profile)** | `GET/PUT /profile`, `GET/POST /profile/visual-profile` | Unified style DNA, fit, privacy consent toggles |
| **OmniCloset** | `GET/POST /wardrobe`, `GET/PUT/DELETE /wardrobe/{id}` | `POST /wardrobe/analyze-image` (FashionCLIP + color), signed S3 upload URLs |
| **OmniStudio** | `GET/POST /outfits`, `POST /wear-events`, `POST /recommendations/outfit` | `POST /studio/try-on` (virtual try-on job), weather-aware outfit scoring |
| **OmniPlan & OmniTransit** | `GET/POST/PUT/DELETE /events`, `/tasks`, `GET /productivity/*` | `POST /transit/plan` (deterministic multi-modal route/cost/departure), Google Calendar OAuth sync |
| **OmniFinance & OmniMarket** | `GET/POST/DELETE /expenses`, `/budgets`, `GET /finance/summary` | `POST /finance/evaluate-purchase` ("Do I Need This?"), `GET /marketplace/search`, `GET /marketplace/providers/status` |
| **OmniMemory & Wellness** | `GET/POST/DELETE /notes`, `/learning`, `/goals`, `/study-sessions`, `/projects`, `/habits`, `/wellness` | `POST /notes/semantic-search` (`pgvector` RAG over user notes & docs) |
| **OP AI & OP Pulse** | `POST /personal-ai/chat`, `POST /personal-ai/action` | `GET /personal-ai/stream` (SSE real states), `GET /pulse/stream` (SSE proactive nudges) |
| **OmniCanvas & OmniSync** | `POST /sync/batch`, `GET /sync/delta` | `GET/PUT /canvas/layout` (user bento layout), unified Web + Android conflict resolution |
| **Weather** | `GET /weather` | Cached Open-Meteo / OpenWeatherMap with deterministic offline fallback |
