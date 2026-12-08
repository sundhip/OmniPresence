# OmniSync Android Integration Plan & Versioned API Contract

## 1. Inspected Android Repository (`sundhip/omniXPERIENCEANDROID`)
Inspected `mobile/` (Flutter/Dart):
- `mobile/lib/core/network/api_client.dart`: Uses `Dio` with `defaultBaseUrl = 'http://10.0.2.2:8000/api/v1'` and `SecureStorage.getToken()` Bearer auth.
- `mobile/lib/core/sync/sync_engine.dart`: Currently maintains an in-memory `_pendingQueue` and posts to `POST /sync/batch` with hardcoded `last_synced_version: 1`, no `base_version` conflict tracking, no delta pull (`GET /sync/changes`), and no conflict UI.
- `mobile/lib/core/database/app_database.dart`: Defines `WardrobeItemModel` with `syncVersion` (`int`), plus local SQLite/Drift models for outfits, money, productivity, and profile.

Because `sundhip/omniXPERIENCEANDROID` is an external GitHub repository that cannot be pushed from this workspace, the backend contracts and web client are implemented in `E:\OmniPresence`, and the exact Android integration steps are specified below.

## 2. Versioned API Contract (`/api/v1/sync/*`)

### `POST /api/v1/sync/batch`
Request:
```json
{
  "device_id": "android-flutter",
  "last_synced_version": 12,
  "mutations": [
    {
      "mutation_id": "uuid-v4",
      "entity_type": "wardrobe_item | outfit | transaction | calendar_event | task | preference | memory | document | notification",
      "entity_id": "uuid-v4",
      "mutation_type": "upsert | delete",
      "base_version": 12,
      "payload_json": { "name": "Navy Blazer", "macro_category": "Outerwear", "primary_color": "Navy" }
    }
  ]
}
```
Response (`200 OK`):
```json
{
  "data": {
    "device_id": "android-flutter",
    "applied": [{ "entity_type": "wardrobe_item", "entity_id": "...", "version": 13 }],
    "idempotent_replays": [],
    "conflicts": [
      {
        "entity_type": "wardrobe_item",
        "entity_id": "...",
        "client_base_version": 10,
        "server_version": 12,
        "client_payload": {},
        "server_snapshot": {}
      }
    ],
    "rejected": [],
    "server_sync_version": 13
  }
}
```

### `GET /api/v1/sync/changes?since_version=12&limit=100`
Returns monotonic `changes[]` (including `delete` tombstones) and `server_sync_version`.

### `POST /api/v1/sync/conflicts/resolve`
Request: `{ "device_id": "android-flutter", "entity_type": "...", "entity_id": "...", "resolution": "keep_server | accept_client", "client_payload": {} }`

## 3. Exact Android Changes Required
1. **Persist Queue in SQLite (`sync_engine.dart` + `app_database.dart`)**: Replace in-memory `_pendingQueue` with a persistent `pending_sync_mutations` table storing `mutation_id`, `entity_type`, `entity_id`, `mutation_type`, `base_version`, and `payload_json`.
2. **Track Server Cursor**: Persist `last_synced_version` in `SecureStorage` / SQLite and pass it to `POST /sync/batch` and `GET /sync/changes?since_version=...`.
3. **401 Token Refresh (`api_client.dart`)**: Intercept `401` responses, call `POST /api/v1/identity/auth/refresh`, update `SecureStorage`, and retry the queued request once.
4. **Conflict Handling**: If `res.data['data']['conflicts']` is non-empty, surface a side-by-side resolution sheet (`Keep Server` vs `Accept Local`) calling `POST /api/v1/sync/conflicts/resolve`.
