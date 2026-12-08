# Phase 15 Report — OP Pulse & OmniInsights

## 1. What Changed
- **Backend Models & Migration**:
  - Extended `Notification` (`category`, `priority`, `dedupe_key`, `data_freshness`, `dismissed_at`) and added `PulsePreference` (`opt_in_enabled`, `push_opt_in`, `timezone_name`, `quiet_hours_start`, `quiet_hours_end`, `max_daily_notifications`, `disabled_categories_json`) in `backend/app/models/system.py`.
  - Generated and applied Alembic migration `8db75058ab62_oppulse_preferences_fields.py`.
- **OP Pulse & OmniInsights Service (`backend/app/services/pulse_insights_service.py`)**:
  - Implemented deterministic threshold-based insight generation covering budget alerts (`>= 80%`), recurring expenses, upcoming event preparation & departure reminders, 24h task deadlines, unworn wardrobe items, laundry reminders, wishlist target price drops, weather-aware outfit advisories, morning briefings, and next-day preparation.
  - Enforced `ZoneInfo` quiet hours, explicit opt-in (`opt_in_enabled`, `push_opt_in`), per-category disabling, daily frequency caps, and `dedupe_key` duplicate prevention.
  - Implemented `compute_omni_insights` returning clearly defined metrics (wardrobe usage, outfit frequency, garment cost-per-wear, budget utilization & spending categories, savings goal progress, task completion, event preparation readiness, recommendation feedback, and non-causal cross-module observations).
- **Backend API (`backend/app/api/v1/endpoints/notifications.py`)**:
  - Added `POST /api/v1/notifications/{id}/dismiss`, `GET / PATCH /api/v1/notifications/pulse/preferences`, `POST /api/v1/notifications/pulse/evaluate`, and `GET /api/v1/notifications/insights`.
- **Frontend Workspace (`src/app/(dashboard)/insights/page.tsx`, `src/components/command-center/CommandShell.tsx`)**:
  - Built `/insights` using `OmniPulse`, `OmniStack`, `OmniCount`, `OmniTimeline`, `OmniChart` (ECharts), `OmniProgressBar`, and `OmniSwitch` across three tabs: **OP Pulse Feed**, **OmniInsights Analytics**, and **Preferences & Quiet Hours**.
  - Added `OmniInsights` (`/insights`) to `NAV_ITEMS` in `CommandShell.tsx`.
- **Tests (`backend/tests/test_phase15_oppulse_omniinsights.py`)**:
  - Verified `ZoneInfo` quiet-hours evaluation, category opt-out, threshold-based notification generation, duplicate prevention, dismissal, cross-user `404` isolation, and metric definitions in OmniInsights.

## 2. Decisions & Constraints
- **Deterministic Rules & Non-Causal Analytics**: All alerts are triggered by verifiable thresholds on real user records; OmniInsights never fabricates an overall lifestyle score or presents correlations as causal claims.
- **Engagement-Free Design**: Notifications are capped by `max_daily_notifications`, suppressed during quiet hours, and deduplicated per day/entity.

## 3. Known Limits
- Periodic background scheduling can invoke `evaluate_pulse_for_user` via Celery Beat / cron when background workers are enabled; in single-process local runs, evaluation is triggered on demand via `/notifications/pulse/evaluate`.

## 4. Verification
- Backend: `E:\OmniPresence\backend\.venv\Scripts\pytest.exe -v` and `ruff.exe check`.
- Frontend: `npx tsc --noEmit` and `npm run build`.

## 5. Manual QA Checklist
- [ ] Open `/insights`, click **Run OP Pulse**, and verify notifications appear in `OmniStack` and `OmniTimeline`.
- [ ] Dismiss a notification and confirm it disappears from the active feed.
- [ ] Switch to **OmniInsights Analytics** and verify every metric displays its explicit definition and ECharts spending breakdown.
- [ ] Toggle a category off in **Preferences & Quiet Hours** and verify it persists on reload.
