# TESTING.md — Quality Assurance & Verification Matrix

> **Rule:** Never claim a feature works unless all relevant checks (typecheck, lint, unit/integration tests, build, and browser inspection) have passed after the final edit.

---

## 1. Existing Test Suites

### Web (`E:\OmniPresence`)
- `npm run lint` — ESLint (`eslint-config-next`)
- `npx tsc --noEmit` — TypeScript strict check
- `npm run build` — Next.js 15 production build
- Acceptance scripts in `scripts/`:
  - `npm run test:all` (`scripts/test-acceptance.ts`)
  - `npm run test:op-ai` (`scripts/test-acceptance-op-ai.ts`)
  - `npm run test:op-ai-general` (`scripts/test-acceptance-op-ai-general.ts`)
  - `npm run test:marketplace` (`scripts/test-acceptance-marketplace.ts`)
  - `npm run test:fashion` (`scripts/test-acceptance-fashionclip.ts`)
  - `npm run test:personalization` (`scripts/test-acceptance-personalization.ts`)
  - `npm run test:features13-22` (`scripts/test-acceptance-features13-22.ts`)

### Backend (`backend/`)
- `pytest` covering:
  - Phase 1–9 suites (currently in `E:\omniXPERIENCEANDROID\backend\tests\`: `test_api.py`, `test_ai_gateway.py`, `test_scoring_engine.py`, `test_weather_service.py`, `test_profile_phase1.py` through `test_production_phase9.py`).
  - To be unified into `E:\OmniPresence\backend\tests\` in Phase 0.

### Android / Flutter (`mobile/`)
- `flutter analyze` and `flutter test` (`mobile/test/*.dart` in `E:\omniXPERIENCEANDROID\mobile\test\`).

---

## 2. Target Verification Gates per Phase

1. **Static Analysis:** `npx tsc --noEmit`, `npm run lint`, `ruff` / `mypy` (Python), `flutter analyze`.
2. **Backend Integration:** `pytest` with isolated test DB, verifying `401` on unauthenticated calls, `403` on cross-user access, and deterministic fallbacks when `GEMINI_API_KEY` is unset.
3. **Frontend & E2E (Playwright / Chrome DevTools):**
   - Responsive viewports: `360px`–`390px` (mobile) and `1440px`–`1920px` (desktop).
   - Both **Chromatic Fusion Dark** (default) and **Chromatic Fusion Light** themes.
   - Keyboard-only navigation (`Tab`, `Enter`, `Escape`) and `prefers-reduced-motion: reduce`.
   - Zero console errors, zero uncaught page errors, zero 5xx network responses.
4. **AI Evaluation:** Deterministic groundedness checks ensuring OP AI never fabricates wardrobe items, prices, or financial totals.
