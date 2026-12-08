# SECURITY.md — Security, Privacy & Compliance Controls

---

## 1. Critical Baseline Findings (Must Fix in Phase 0)

| Severity | Finding | Location | Remediation |
| :-: | :--- | :--- | :--- |
| **P0** | Fail-open JWT auth returns `"user_default_001"` on missing/invalid token | `omniXPERIENCEANDROID/backend/app/core/security.py` | Raise HTTP `401 Unauthorized` on missing or invalid JWT; create explicit `get_optional_user` only for public/health routes |
| **P0** | Hardcoded default `SECRET_KEY` and `SUPABASE_JWT_SECRET` | `backend/app/core/config.py` | Require `SECRET_KEY` from environment in production; fail startup if default/weak secret is detected when `ENV=production` |
| **P0** | Wildcard CORS (`BACKEND_CORS_ORIGINS = ["*"]`) with `allow_credentials=True` | `backend/app/core/config.py` | Restrict to explicit allowlisted Web origin(s) in production |
| **P1** | Web client stores auth & user data in `localStorage` | `OmniPresence/src/lib/storage.ts` | Migrate Web to server-backed FastAPI sessions + isolate Demo Mode |

---

## 2. Security Controls

1. **Authentication & Session Hygiene:**
   - Passwords hashed with Argon2id / PBKDF2-SHA512 (unique per-user salt).
   - Short-lived JWT access tokens + rotating refresh tokens; Web uses `HttpOnly`, `SameSite=Lax`, `Secure` cookies via Next.js BFF.
2. **Authorization & Ownership:**
   - Every query and mutation filters by `user_id == current_user.id`. Never trust client-supplied `user_id`.
3. **Input Validation & Injection Prevention:**
   - Strict Pydantic v2 schemas (backend) and Zod schemas (frontend); SQLAlchemy parameterized ORM queries only.
4. **Private Media & Upload Validation:**
   - Validate MIME type, magic bytes, and max file size (`<= 10 MB`) before accepting wardrobe/face uploads.
   - Store files in private S3-compatible buckets scoped by `users/{user_id}/...` and serve via short-lived presigned URLs.
5. **Rate Limiting & Security Headers:**
   - Valkey/Redis-backed rate limiting on `/auth/*`, `/personal-ai/*`, and upload endpoints.
   - Enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, and CSP headers.
6. **Privacy, Audit & GDPR/Play Store Compliance:**
   - Append-only `audit_logs` for auth events, data exports, and destructive actions.
   - Explicit consent flags in `OmniTwin` for face/visual analysis and AI personalization.
   - Full account export (`GET /api/v1/auth/export`) and permanent cascading deletion (`DELETE /api/v1/auth/me`).
