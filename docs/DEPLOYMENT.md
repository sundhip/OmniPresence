# DEPLOYMENT.md — Environments, Infrastructure & Release

---

## 1. Local Development Topology

| Service | Command / Port | Notes |
| :--- | :--- | :--- |
| **Web (Next.js 15)** | `npm run dev` (`:3000`) | Proxies/calls FastAPI at `NEXT_PUBLIC_API_URL` |
| **Core API (FastAPI)** | `uvicorn app.main:app --reload` (`:8000`) | SQLite (`aiosqlite`) by default or local PostgreSQL + `pgvector` |
| **FashionCLIP Worker** | `npm run fashion-clip` (`:8001` recommended when co-running with FastAPI `:8000`) | PyTorch zero-shot fashion classifier |
| **Local LLM (Optional)** | `ollama serve` (`:11434`) | Offline/private LLM inference |
| **Cache & Broker (Phase 0+)** | Valkey / Redis (`:6379`) | Caching, rate limiting, Celery broker |

> **Port Conflict Note:** Currently both `backend/app/main.py` and `package.json`'s `fashion-clip` script default to port `8000`. In Phase 0 unification, FastAPI remains on `:8000` and `fashion_clip_service` moves to `:8001`.

---

## 2. Production Topology

- **Web:** Vercel or containerized Next.js (`next build` + `next start`).
- **Backend Modular Monolith:** Containerized FastAPI + Uvicorn/Gunicorn workers (Railway / Cloud Run / Fly.io) — see existing `railway.json`.
- **Database:** Managed PostgreSQL 16 with `pgvector` enabled + Alembic migrations run as a pre-deploy step.
- **Cache & Queue:** Managed Valkey/Redis + Celery worker container for embeddings, RAG indexing, and OP Pulse checks.
- **Object Storage:** Private S3-compatible bucket (AWS S3 / Cloudflare R2 / MinIO) with presigned URLs.
- **Inference Workers:** Dedicated GPU/CPU container for FashionCLIP + vLLM (or managed Gemini API with local deterministic fallback).

---

## 3. Environment & Release Guardrails

- Required in production: `ENV=production`, `SECRET_KEY` (32+ random bytes), `DATABASE_URL` (PostgreSQL), `VALKEY_URL`, `S3_BUCKET` + credentials, `ALLOWED_ORIGINS`.
- Never commit `.env` files, API keys, or service account JSONs.
- Never deploy to production or run destructive database migrations without explicit user approval.
