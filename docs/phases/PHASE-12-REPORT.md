# Phase 12 Report — OmniTransit (Mobility, Travel & Environmental Intelligence)

## 1. What Changed
- **Backend Configuration & Models**:
  - Added optional provider configuration (`OPEN_METEO_BASE_URL`, `OSRM_BASE_URL`, `NOMINATIM_BASE_URL`, `GTFS_FEED_URL`, `GTFS_RT_URL`, `TRANSIT_USER_AGENT`) in `backend/app/core/config.py`.
  - Extended `Journey` in `backend/app/models/mobility.py` with `distance_km`, `data_freshness`, and `cost_assumptions`, applied via Alembic migration `724c1220f728_omnitransit_fields.py`.
  - Added `data_freshness` (`"live"` vs `"estimated_fallback"`) to `WeatherResponse` in `backend/app/schemas/weather.py` and `backend/app/services/weather_service.py`.
- **Backend Service & API (`backend/app/services/transit_service.py`, `backend/app/api/v1/endpoints/mobility.py`)**:
  - `GET /api/v1/mobility/providers/status`: honestly reports MapLibre, Nominatim, OSRM, GTFS/GTFS-RT, and Open-Meteo configuration state.
  - `GET /api/v1/mobility/locations/search`: searches user-owned `SavedLocation`s and Nominatim (when configured).
  - `POST /api/v1/mobility/routes/compare`: compares `walk`, `cycle`, `drive` (live OSRM if configured, otherwise deterministic Haversine + 1.25x street detour labeled `estimated` with documented INR/km assumptions), and `transit` (honestly reports `unavailable` when no GTFS feed is configured). Connects with `OmniPlan` (departure window), `OmniStudio` (weather-aware outfit), `OmniFinance` (remaining budget), and OP AI route explanation.
  - `GET / POST / DELETE /api/v1/mobility/journeys` and `DELETE /api/v1/mobility/locations/{id}` with strict `user_id` isolation.
- **Frontend Workspace (`src/app/(dashboard)/transit/page.tsx`, `src/components/command-center/CommandShell.tsx`)**:
  - Built `/transit` map-first workspace using `maplibre-gl` with OpenStreetMap attribution + animated SVG route drawing overlay, location search, optional `navigator.geolocation`, `OmniMorph` route mode explorer, `OmniWeather`, `OmniTimeline` departure view, `OmniConnect`, saved locations, and journey history.
- **Tests (`backend/tests/test_phase12_omnitransit.py`)**:
  - Verified provider honesty, saved locations + search, route comparison (`estimated` vs `unavailable` transit), event departure calculation, cross-module budget & outfit links, journey CRUD, and cross-user `404` isolation.

## 2. Decisions & Constraints
- **Data Honesty**: Never presents simulated routes, weather, or transit schedules as live data; every route and weather payload explicitly declares `data_freshness` (`live`, `scheduled`, `estimated`, `estimated_fallback`, or `unavailable`).
- **Provider Policy**: Nominatim and OSRM integrations use explicit `User-Agent` headers and short timeouts, and degrade cleanly to deterministic Haversine estimates when unconfigured/offline.

## 3. Known Limits
- Live OSRM routing, Nominatim geocoding, and GTFS/GTFS-Realtime public transit require external feed/server configuration (`OSRM_BASE_URL`, `NOMINATIM_BASE_URL`, `GTFS_FEED_URL`, `GTFS_RT_URL`).

## 4. Verification
- Backend: `E:\OmniPresence\backend\.venv\Scripts\pytest.exe -v` and `ruff.exe check`.
- Frontend: `npx tsc --noEmit` and `npm run build`.

## 5. Manual QA Checklist
- [ ] Open `/transit`, verify MapLibre canvas renders with `© OpenStreetMap contributors` attribution and animated route line.
- [ ] Click **Use Current Location** and verify graceful handling whether permission is granted or denied.
- [ ] Click **Compare Routes**, verify `walk`/`cycle`/`drive` show `estimated` (or `live` if OSRM configured) with cost assumptions, and `Public Transit` shows `unavailable` when GTFS is unconfigured.
- [ ] Link an `OmniPlan` event and verify `OmniTimeline` displays the recommended departure time.
