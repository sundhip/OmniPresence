# DATABASE_SCHEMA.md — Persistent Data Model

> **Production Engine:** PostgreSQL 16 + `pgvector` extension
> **Local/Offline Engine:** SQLite (`aiosqlite` for local dev/tests; Flutter local SQLite cache on Android)
> **Migrations:** Alembic (replacing startup `ALTER TABLE` scripts in `database.py`)

---

## 1. Core Entity Groups (User-Scoped via `user_id` FK)

Every user-owned table includes `id` (UUID/string PK), `user_id` (indexed FK -> `users.id` with `ON DELETE CASCADE`), `created_at`, `updated_at`, and `deleted_at` (soft-delete tombstone for `OmniSync`).

### Identity & OmniTwin
- `users`: `id`, `email` (unique), `hashed_password`, `is_active`, `created_at`
- `profiles`: `user_id`, `display_name`, `age`, `gender`, `location`, `height_cm`, `weight_kg`, `body_type`, `onboarding_completed`
- `preferences`: `user_id`, `occasions`, `lifestyle`, `priorities`, `primary_style`, `secondary_styles`, `primary_fit`, `secondary_fit`, `neutral_colors`, `colors_to_experiment`, `experimentation_score`, `comfort_appearance_score`
- `visual_profiles`: `user_id`, `face_shape`, `skin_undertone`, `contrast_level`, `landmark_summary_json`, `consent_granted`

### OmniCloset & OmniStudio
- `wardrobe_items`: `id`, `user_id`, `name`, `macro_category`, `subcategory`, `primary_color`, `secondary_colors`, `brand`, `season`, `occasions`, `image_key` (private S3 key), `clip_embedding` (`vector(512)` in pgvector), `wear_count`, `last_worn_at`, `is_favorite`
- `outfits`: `id`, `user_id`, `name`, `occasion`, `weather_context`, `item_ids_json`, `score_breakdown_json`
- `wear_events`: `id`, `user_id`, `wardrobe_item_id`, `outfit_id`, `worn_at`, `occasion`, `feedback_rating`

### OmniPlan, OmniFinance, OmniMemory & Wellness
- `events` & `tasks`: Calendar events (with inferred `formality`, `dress_code`, `readiness_score`) and tasks/todos
- `expenses` & `budgets`: Deterministic financial records (`amount_minor_units`, `currency`, `category`, `occurred_at`)
- `knowledge_notes`, `learning_items`, `goals`, `study_sessions`, `projects`: Notes & documents with `embedding` (`vector(384/768)`) for `pgvector` RAG
- `habits` & `wellness_logs`: Daily routines and wellness check-ins

### OmniSync, OmniCanvas & Audit
- `sync_checkpoints`: `user_id`, `device_id`, `last_pulled_at`, `cursor`
- `canvas_layouts`: `user_id`, `workspace_name`, `bento_grid_json`
- `audit_logs`: `id`, `user_id`, `action`, `resource_type`, `resource_id`, `ip_hash`, `created_at`
