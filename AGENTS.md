# AGENTS.md — omniXperience Engineering Operating Manual

> **Product:** omniXperience — *One Intelligence. Infinite Experiences.*
> **Repositories:**
> - Web & Unified Platform Monorepo: `E:\OmniPresence` (`https://github.com/sundhip/OmniPresence`)
> - Android / Flutter & Phase 1–9 Backend Reference: `E:\omniXPERIENCEANDROID` (`https://github.com/sundhip/omniXPERIENCEANDROID`)
> **Persistent Source of Truth:** This file and all documents under `docs/` (`MASTER_SPEC.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `ANIMATION_SYSTEM.md`, `AI_MODEL_REGISTRY.md`, `API_CONTRACTS.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `TESTING.md`, `IMPLEMENTATION_STATUS.md`, `DEPLOYMENT.md`).

---

## 1. Non-Negotiable Engineering Rules

1. **Audit Before Changing:** Always read the relevant existing files in both `E:\OmniPresence` and `E:\omniXPERIENCEANDROID` before modifying code. Preserve working systems and unify rather than blindly rewriting.
2. **Incremental Vertical Slices:** Never implement the entire roadmap at once. Work strictly in approved phases. Each phase must deliver a complete vertical slice (UI + API + DB + auth/ownership + tests + docs).
3. **Production Quality Only:**
   - No dead buttons, fake AI responses, fabricated analytics, hardcoded personal data, or placeholder production logic.
   - Demo mode must be explicitly labeled (`DEMO_MODE`) and strictly isolated from authenticated user data.
   - Every feature requires loading, empty, error, and success states.
4. **AI & Deterministic Grounding:**
   - Use deterministic engines for all financial math, dates, distances, readiness scores, and numerical analytics.
   - Never allow an LLM to execute raw SQL, shell commands, or unrestricted network requests. All AI actions must route through validated, permission-aware backend tools.
   - Never invent wardrobe items, transactions, prices, weather, routes, or calendar events. Surface an honest unavailable state when data is missing.
5. **Security & Privacy:**
   - Fail closed on authentication (`401 Unauthorized` when JWT is missing or invalid; never fall back to a default user).
   - Validate all inputs with Pydantic (backend) and Zod (frontend).
   - Parameterized queries only, private user-scoped object storage, rate limiting, audit logging, and full data export/deletion (`DELETE /api/v1/auth/me`).
6. **Design & Motion Standards:**
   - Follow **OmniFluid — Chromatic Fusion** (`docs/DESIGN_SYSTEM.md`) with **Chromatic Fusion Dark** as default and **Chromatic Fusion Light** as parity theme.
   - Follow **OmniMotion** (`docs/ANIMATION_SYSTEM.md`): interruptible, reversible, `prefers-reduced-motion` compliant, no artificial delays, and AI animations tied to real backend states.
7. **Verification Before Reporting:**
   - Never claim a feature works without running build, lint, typecheck, and automated tests, plus browser inspection for UI changes.
   - Do not deploy to production, delete user data, or run destructive migrations without explicit user approval.

---

## 2. Phase Workflow Checklist

Before starting any phase:
1. Inspect relevant existing code in `src/`, `backend/`, `services/`, and `mobile/`.
2. Identify dependencies, schema impacts, and risks.
3. Propose/confirm the phase implementation plan.
4. Implement vertical slices while keeping existing tests green.
5. Run typecheck, lint, unit/integration tests, and production build.
6. Inspect the live UI with browser tools (desktop `1440px` + mobile `390px`, Dark + Light themes).
7. Update `docs/IMPLEMENTATION_STATUS.md` and relevant `docs/*.md` files.
8. Create a descriptive Git commit after verification.

---

## 3. Document Index

| Document | Purpose |
| :--- | :--- |
| [MASTER_SPEC.md](docs/MASTER_SPEC.md) | Product vision, 18 core systems, cross-module intelligence, and phased roadmap |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Unified web, Android, FastAPI modular monolith, and inference worker topology |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | OmniFluid — Chromatic Fusion tokens, typography, themes, bento rules |
| [ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md) | OmniMotion primitives, physics, reduced-motion, and state-driven AI motion |
| [AI_MODEL_REGISTRY.md](docs/AI_MODEL_REGISTRY.md) | Specialized models, licensing, hardware, routing, and offline fallbacks |
| [API_CONTRACTS.md](docs/API_CONTRACTS.md) | Shared REST/SSE/WebSocket contracts for Web and Android |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | PostgreSQL + pgvector + SQLite sync schema and migration strategy |
| [SECURITY.md](docs/SECURITY.md) | Auth, RBAC/ownership, secrets, uploads, rate limits, privacy & audit |
| [TESTING.md](docs/TESTING.md) | Test suites, acceptance criteria, and verification commands |
| [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | Honest audit of Web, Backend, AI Services, and Android parity |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Local dev, Docker/Compose, production topology, and CI/CD |
