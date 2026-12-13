# AIRAWARE — Changelog

All notable changes across the AIRAWARE evolution are documented below.

## [1.1.0] — Global Platform Evolution (Current)
### Added
- **Modular Layer 02 Provider Adapters (`src/adapters/`):**
  - `openMeteoAdapter.js`: Bounded 10s timeouts, 1 transient retry, 5-minute TTL in-memory cache (`getCacheStats()`), and clean coordinate/city resolution.
  - `nasaGibsAdapter.js`: NASA GIBS MODIS Terra Aerosol (~10 km) and VIIRS True Color (~375 m) descriptors with explicit optical/cloud limitations and `classifyAodColumn()`.
  - `firestoreSensorAdapter.js`: Non-PII public Firestore `sensors` REST reader.
- **API Gateway & Observability (`src/middleware/`, `src/services/`):**
  - `rateLimiter.js`: Sliding-window 120 req/min/IP limiter emitting `X-RateLimit-*` headers and `429` JSON payloads.
  - `apiTelemetry.js`: In-memory endpoint latency and error counters exposed at `GET /api/v1/metrics`.
- **New API Capabilities (`server.js` & `js/data.js`):**
  - `GET /api/v1/compare?cityA=...&cityB=...`: Side-by-side regional air quality, weather, 24h mean PM2.5, and AOD comparison.
  - `GET /api/v1/locations`: Added `page`, `limit`, `provenance`, and `bbox` filtering.
  - Added `computeSeriesStatistics()` (min/max/mean/median/stdDev/missingCount) and `computePearsonCorrelation()` (`pm25VsTemp`, `pm25VsHumidity`, `pm25VsWind`).
- **Frontend Analytics & History Enhancements (`index.html`, `css/styles.css`, `js/app.js`):**
  - Chart time-range switcher (`48h`, `96h`, `120h`) and dual-axis weather overlays (`Wind`, `Humidity`).
  - Live PM2.5 summary statistics and weather correlation bar (`#stats-correlation-bar`).
  - Regional Air Quality Comparison workspace (`#compare-results`).
  - Community Sensor contribution reading history panel (`#sensor-history-panel`) backed by Firestore.
  - Expanded OpenAPI 3.0 spec (`/api/v1/openapi.json`) and API Explorer buttons for `/api/v1/compare` and `/api/v1/metrics`.
- **Documentation & Tests:** Added comprehensive `docs/` engineering suite and expanded `tests/test_aqi.js` to cover all new modules.

## [1.0.1] — Firebase Integration & Predictive Science
- Provisioned Firebase project `gen-lang-client-0877435925` and Firestore database.
- Authored `firebase-blueprint.json`, `firestore.rules` (Eight Pillars), `eslint.config.mjs`, `security_spec.md`, and `js/firebase-client.js`.
- Migrated static app to Express `server.js` on port 3000 with `/api/v1/*`, damped-trend AI forecasting, Z-score anomaly detection, NASA GIBS overlays, and community sensor registration.

## [1.0.0] — Initial AIRAWARE MVP (`Vedrathod21/airaware`)
- Initial Cloud Dynasty static web dashboard, Open-Meteo live search, Leaflet map with sample locations, Chart.js PM2.5/PM10 trend chart, and baseline AQI unit tests.
