# AIRAWARE — Technical Architecture Specification

**Organization:** Cloud Dynasty × AIRAWARE  
**Architecture Standard:** 10-Layer Global Environmental Intelligence Platform  
**Status:** Evolved Production Runtime (Express + Firebase Firestore/Auth + Modular Provider Adapters)

---

## 1. Permanent Organization Registry (Sections 7 & 8)

AIRAWARE preserves the complete original Cloud Dynasty × AIRAWARE professional organization without renaming or merging roles:

### 1.1 Five Primary Teams (Exact Registry)
1. **PRIMARY TEAM 01 — Environmental Research & Innovation Team**: Governs EPA PM2.5→AQI breakpoints, hygroscopic RH drift flags, PM10/PM2.5 physical ratio validation, Pearson weather correlations, and satellite AOD scientific disclaimers.
2. **PRIMARY TEAM 02 — Software & Platform Development Team**: Owns `server.js`, Layer 02 provider adapters (`src/adapters/*`), sliding-window rate limiting (`src/middleware/rateLimiter.js`), TTL caching, OpenAPI 3.0 contracts, and `index.html` / `css/styles.css` / `js/app.js`.
3. **PRIMARY TEAM 03 — IoT, Electronics & Sensor Engineering Team**: Owns the Phase 2 ESP32 + PMS5003/SDS011/SPS30 + BME280 telemetry contract, hardware stack enums, and sensor calibration status modeling.
4. **PRIMARY TEAM 04 — AI, Data Science & Environmental Intelligence Team**: Owns damped-trend + 24h diurnal harmonic forecasting, rolling Z-score anomaly detection, series statistics, and model performance/uncertainty reporting.
5. **PRIMARY TEAM 05 — GIS, Mapping & Global Infrastructure Team**: Owns Leaflet dark geospatial visualization, bounding-box geographic queries (`bbox`), NASA GIBS WMTS overlays, and future PostGIS global indexing.

### 1.2 Activated Global Architecture Specialists (Responsibilities & Deliverables)
- **Global Platform Architect & Distributed Systems Architect**: Designed the 10-layer modular monolith with clean service extraction boundaries (`src/adapters`, `src/middleware`, `src/services`).
- **Cloud Solutions & Data Platform Architect**: Defined the dual persistence track — active Firebase Firestore (`/users`, `/sensors`, `/sensors/{id}/readings`) and target TimescaleDB/PostGIS schema (`docs/DATABASE_SCHEMA.md`).
- **Data Governance & Environmental Data Standards Specialist**: Enforced explicit `dataProvenance` tagging, `regulatoryGrade: false`, and non-equivalence warnings for satellite AOD vs ground PM2.5 (`docs/DATA_GOVERNANCE_DOCUMENTATION.md`).
- **API Security Architect & Privacy Engineer**: Implemented sliding-window rate limiting, zero-trust Firestore rules (`firestore.rules`), PII isolation (`/users/{uid}`), and XSS output escaping (`escapeHtml`).
- **Geospatial Infrastructure & Satellite Data Engineer**: Integrated NASA GIBS EOSDIS MODIS/VIIRS layers with spatial resolution, temporal cadence, and cloud-cover caveats (`src/adapters/nasaGibsAdapter.js`).
- **MLOps & Site Reliability Engineer**: Added residual RMSE tracking, confidence bounds, `/api/v1/health`, and `/api/v1/metrics` observability (`src/services/apiTelemetry.js`).
- **Internationalization, Accessibility & Disaster Recovery Specialists**: Established semantic landmarks, responsive CSS breakpoints, OpenAPI 3.0 standards, and `docs/DEPLOYMENT_GUIDE.md` recovery checklists.

### 1.3 Five Original Departments (Preserved)
1. **Research & Innovation**
2. **Concept & Creative Design**
3. **Technical Engineering**
4. **Testing, Safety & Quality**
5. **Production & Project Management**

### 1.4 Ten Original Special Divisions (Preserved)
1. **Open Data** · 2. **Citizen Science** · 3. **Sensor Network** · 4. **Environmental Intelligence** · 5. **Global Mapping** · 6. **Open API** · 7. **Research Collaboration** · 8. **Sustainability** · 9. **Security & Privacy** · 10. **Community Operations**

---

## 2. Existing Project Inventory & Classification (Section 3: A–F)

| Component | Classification | File(s) | Notes & Evolution Action |
|---|---|---|---|
| Cloud Dynasty UI & Design Tokens | **A — Fully Implemented** | `index.html`, `css/styles.css` | Preserved `#030509`, `#080F1D`, `#C8A96B`, `#6550A0`, `#315D91` and typography intact. |
| AQI & Quality Science Engine | **A — Fully Implemented** | `js/data.js` | Enhanced with `computeSeriesStatistics` (missing count) and `computePearsonCorrelation`. |
| Live Air Quality & Weather Search | **A — Fully Implemented** | `server.js`, `src/adapters/openMeteoAdapter.js` | Extracted into modular adapter with 10s timeout, 1 retry, and 5-min TTL cache. |
| Interactive Dark Map & Satellite Layers | **A — Fully Implemented** | `js/app.js`, `src/adapters/nasaGibsAdapter.js` | Added MODIS/VIIRS spatial resolution & cloud/AOD notes + node provenance filters. |
| Historical Charts & Regional Comparison | **A — Fully Implemented** | `js/app.js`, `server.js` | Added `48h/96h/120h` ranges, wind/humidity dual-axis overlays, `spanGaps: false` for missing data, and `/api/v1/compare`. |
| AI Pollution Prediction & Anomalies | **B — Implemented (Statistical Baseline)** | `js/data.js`, `/api/v1/predict` | Damped-trend + 24h diurnal harmonic forecaster + Z-score anomalies with RMSE & 90% CI; labeled clearly as statistical forecast. |
| Community Sensor Registry & Auth | **A — Fully Implemented (Client Auth Untested in CLI)** | `js/firebase-client.js`, `firestore.rules`, `firebase-blueprint.json` | Google Auth + Firestore CRUD + sensor reading history viewer; non-PII REST reader in `firestoreSensorAdapter.js`. |
| Open Environmental API v1 | **A — Fully Implemented** | `server.js`, `src/middleware/rateLimiter.js`, `src/services/apiTelemetry.js` | Added 120 req/min sliding-window rate limiter, `page`/`limit`/`provenance`/`bbox` filters, `/api/v1/metrics`, `/api/v1/openapi.json`. |
| Sample Global Map Markers | **D — Demonstration / Simulated** | `js/data.js` (`SAMPLE_LOCATIONS`) | Explicitly labeled `(Demo)` and `dataProvenance: "simulated"`. |
| Phase 2 ESP32 MQTT Ingestion Broker | **E — Planned / Contract Ready** | `index.html` (`#sensors`), `docs/DATABASE_SCHEMA.md` | Payload contract defined; live MQTT broker deferred until physical hardware rollout. |
| Multi-Region TimescaleDB / PostGIS + Redis | **E/F — Target Global Scale Architecture** | `docs/DATABASE_SCHEMA.md` | Designed and documented; deferred to avoid premature infrastructure cost in single-node stage. |

---

## 3. 10-Layer Global Platform Architecture (Section 5)

| Layer | Name | Current Implementation | Target Global Scale Evolution |
|---|---|---|---|
| **01** | Global User Experience | Responsive Cloud Dynasty web dashboard (`index.html`, `css/styles.css`, `js/app.js`) | Multi-language i18n bundles, mobile PWA offline capture, dedicated researcher portal |
| **02** | Global Data Acquisition | `src/adapters/openMeteoAdapter.js`, `nasaGibsAdapter.js`, `firestoreSensorAdapter.js` | Pluggable OpenAQ v3, Copernicus CAMS NetCDF, NOAA GFS, Sentinel-5P TROPOMI adapters |
| **03** | Data Ingestion & Processing | `AbortSignal.timeout(10000)`, transient retry, QA validation, missing-data counts | EMQX MQTT broker + Apache Kafka topic partitioning + async worker queues |
| **04** | Global Data Management | Firebase Firestore (`/users`, `/sensors`, `/sensors/{id}/readings`) + 5-min TTL cache | PostgreSQL 16 + PostGIS + TimescaleDB hypertables + Redis cluster + Object storage |
| **05** | Global Intelligence Engine | `js/data.js` (`pm25ToAqi`, QA scoring, damped-trend forecast, Z-score anomalies, Pearson `r`) | ML training pipelines (SARIMA/XGBoost/GNN) with time-based splits and drift alerts |
| **06** | Global API Infrastructure | Express `/api/v1/*`, OpenAPI 3.0.3 spec, CORS, `rateLimiter.js` (`X-RateLimit-*`) | Distributed API Gateway (Kong/Envoy), developer API keys, OAuth scopes |
| **07** | Global Geospatial Infrastructure | Leaflet dark basemap, NASA GIBS WMTS tiles, plume radius & `bbox` query filtering | MapLibre GL + PostGIS GIST spatial indexing + vector pollution heatmaps |
| **08** | Security & Identity | Google Firebase Auth, `firestore.rules` (Eight Pillars), PII isolation, `escapeHtml` | Hardware mTLS / per-device HMAC tokens for ESP32 MQTT publishers |
| **09** | Global Operations & Observability | `apiTelemetry.js` (`/api/v1/metrics`), `/api/v1/health`, cache hit metrics | OpenTelemetry traces, Prometheus + Grafana SLO dashboards, automated multi-region backups |
| **10** | Open Global Ecosystem | Public CORS REST API, OpenAPI 3.0 spec, `docs/` governance & schema specifications | Academic Parquet data exports, OGC SensorThings interoperability |

---

## 4. Feature Enhancement & Discovery Engine Matrix (Section 9)

| Priority | Feature | Current Limitation Addressed | Implemented Change / Next Action | Verification Criteria |
|---|---|---|---|---|
| **P0** | Data Provenance & Security | Unthrottled API & unvalidated client writes | `rateLimiter.js` (120 req/min/IP) + `firestore.rules` Eight Pillars | `npm test` (429 test) + `eslint firestore.rules` |
| **P1** | Upstream Resilience & Caching | Direct `fetch` without retry or cache | `openMeteoAdapter.js` (10s timeout, 1 retry, 5m TTL cache) | `GET /api/v1/health` cache telemetry & live API tests |
| **P1** | Historical & Weather Correlation | Fixed 96h chart, no weather overlay or stats | Added `48h/96h/120h`, Wind/Humidity dual axis, `spanGaps: false`, Pearson `r` | `computeSeriesStatistics`, `computePearsonCorrelation` unit tests |
| **P2** | Regional Pollution Comparison | Single-city inspection only | Added `GET /api/v1/compare` + Regional Comparison UI table | Live `GET /api/v1/compare?cityA=Delhi&cityB=London` |
| **P2** | Community Sensor History | No UI to inspect past readings per sensor | Added `viewSensorHistory` reading table powered by `loadSensorReadings` | `js/firebase-client.js` query + UI panel (`Auth` flow manual) |
| **P2** | Paginated & Geographic Locations | Unbounded full location list | Added `page`, `limit`, `provenance`, `bbox` query parameters | Live `/api/v1/locations?provenance=simulated&bbox=...` |
| **P3** | Hardware MQTT Ingestion | ESP32 contract documented only | Planned EMQX MQTT ingest worker + HMAC device auth (Phase 4) | Phase 4 integration test suite |
| **P4** | Global TimescaleDB + Redis | Single-process memory cache & Firestore limits | Planned PostgreSQL/PostGIS/TimescaleDB + Redis cluster (Phase 5) | Load test & multi-replica validation |

---

## 5. System Architecture & Knowledge Graph (Section 19)

```mermaid
flowchart TB
  subgraph Client["Layer 01 & 07 — Cloud Dynasty Web Client"]
    UI["index.html + css/styles.css + js/app.js"]
    FBSDK["js/firebase-client.js (Auth + Firestore v11.4)"]
    SCI_FE["js/data.js (UMD Science Engine)"]
  end

  subgraph Gateway["Layer 06 & 09 — Express Server (Port 3000)"]
    RL["rateLimiter.js (120 req/min/IP)"]
    TEL["apiTelemetry.js (/api/v1/metrics)"]
    API["server.js (/api/v1/*)"]
    SCI_BE["js/data.js (AQI, QA, Forecast, Correlations)"]
  end

  subgraph Adapters["Layer 02 & 03 — Provider Adapters"]
    OM["openMeteoAdapter.js (5m TTL Cache + Retry)"]
    GIBS["nasaGibsAdapter.js (MODIS/VIIRS WMTS)"]
    FSAD["firestoreSensorAdapter.js (Public REST Query)"]
  end

  subgraph External["Upstream & Persistence"]
    OM_API["Open-Meteo AQ / Weather / Geocoding"]
    NASA_WMTS["NASA GIBS EOSDIS Tile Servers"]
    FB_DB["Firebase Auth & Firestore Database"]
  end

  UI --> RL --> TEL --> API
  API --> SCI_BE
  API --> OM --> OM_API
  API --> GIBS
  API --> FSAD --> FB_DB
  UI --> NASA_WMTS
  FBSDK --> FB_DB
```

```mermaid
graph LR
  User["Citizen / Researcher"] -->|Google OAuth| Auth["Firebase Auth"]
  Auth -->|owns uid| Profile["/users/{uid} (Private PII)"]
  Auth -->|registers| Sensor["/sensors/{sensorId}"]
  Sensor -->|has provenance| Prov["dataProvenance & calibrationStatus"]
  Sensor -->|Master Gate| Reading["/sensors/{id}/readings/{rid}"]
  Reading -->|updates snapshot| Sensor
  Reading -->|scored by| QA["Quality Engine (0-100)"]
  Location["City / Lat-Lon Query"] -->|resolved by| OpenMeteo["Open-Meteo AQ + Weather"]
  OpenMeteo -->|hourly series| Forecast["Damped-Trend + Diurnal AI"]
  OpenMeteo -->|hourly series| Anomaly["Z-Score Outlier Detector"]
  OpenMeteo -->|paired with weather| Corr["Pearson Correlation Engine"]
  Location -->|tile overlay| Satellite["NASA GIBS MODIS / VIIRS"]
```

---

## 6. Final Acceptance Criteria Checklist (Section 22)

- [x] Existing project functionality preserved (`index.html`, `css/styles.css`, `js/data.js`, `js/app.js`, `tests/test_aqi.js`).
- [x] Original five professional teams preserved verbatim.
- [x] All five original departments preserved verbatim.
- [x] All ten original special divisions preserved verbatim.
- [x] All eight mandatory selected features retained and enhanced.
- [x] 10-layer global platform architecture designed and documented.
- [x] Modular architecture implemented (`src/adapters/*`, `src/middleware/*`, `src/services/*`) and documented.
- [x] Data acquisition architecture documented with independent provider adapters.
- [x] Unified environmental data model defined (`firebase-blueprint.json` + target PostGIS/TimescaleDB schema in `docs/DATABASE_SCHEMA.md`).
- [x] Geospatial infrastructure designed and implemented (Leaflet, NASA GIBS WMTS, `bbox` filtering).
- [x] Global API architecture defined and live (`/api/v1/*`, `/api/v1/openapi.json`, rate limiting, telemetry).
- [x] Community sensor infrastructure prepared (Firebase Auth/Firestore CRUD + reading history + Phase 2 ESP32 contract).
- [x] AI forecasting architecture defined and live (`forecastPollutantSeries`, `detectPollutantAnomalies`, 90% CI, RMSE).
- [x] Satellite integration architecture defined and live (MODIS AOD, VIIRS True Color, explicit non-PM2.5 caveats).
- [x] Security and privacy architecture addressed (`firestore.rules` Eight Pillars, PII isolation, rate limiter, `escapeHtml`).
- [x] Data provenance implemented (`community_measured`, `public_model_estimate`, `satellite_estimated`, `ai_statistical_forecast`, `simulated`).
- [x] Testing strategy established and executed (`tests/test_aqi.js` 17/17 passing, live HTTP checks, ESLint security rules).
- [x] Actual code changes documented (`docs/CHANGELOG.md`).
- [x] Existing functionality regression-tested (verified in `docs/TESTING_REPORT.md`).
- [x] Deployment instructions prepared (`docs/DEPLOYMENT_GUIDE.md`).
- [x] Outstanding limitations documented honestly (`docs/SECURITY_AUDIT_REPORT.md`, `docs/TESTING_REPORT.md`).

---

## 7. Meta-Intelligence Review (Section 23 — 13-Point Evaluation)

1. **International scalability?** Yes at application/API level (global geocoding, coordinate queries, `bbox` filtering); horizontal database scaling requires migrating from single-instance memory cache/Firestore to Redis + TimescaleDB/PostGIS when node count exceeds free-tier bounds.
2. **New data providers without rewriting?** Yes — Layer 02 adapters (`src/adapters/*`) isolate upstream schemas behind normalized payloads.
3. **New sensor types?** Partially constrained by strict `hardwareModel` allowlist in `firestore.rules` and `firebase-blueprint.json` (intentional security control); adding a hardware model is a controlled enum update + rule redeploy.
4. **New environmental parameters?** Straightforward in `openMeteoAdapter.js` and `js/data.js`; Firestore `SensorReading` schema requires explicit allowlist expansion for new fields.
5. **Localized configurations per country?** Currently uses English UI and US EPA AQI + European AQI; adding localized AQI scales (e.g., India NAQI, China AQI) and i18n bundles is recommended for Phase 4.
6. **Researcher access to standardized data?** Yes via JSON REST `/api/v1/*` and OpenAPI 3.0 spec; bulk CSV/Parquet export is recommended next.
7. **Developer API integration?** Ready immediately via CORS-enabled `/api/v1/*`, `X-RateLimit-*` headers, and `/api/v1/openapi.json`.
8. **Economical operation?** Yes — single Express process, free Open-Meteo & NASA GIBS tiers, 5-minute TTL cache reducing upstream calls, and zero unnecessary paid infrastructure.
9. **Unnecessary complexity?** Avoided — kept a clean modular monolith without premature Kafka/Kubernetes overhead.
10. **Can data reliability be improved?** Yes — integrate co-location automated drift calibration and OpenAQ reference station cross-checks.
11. **Scientific limitations?** Explicitly disclosed: CAMS grid smoothing, low-cost optical sensor RH bias (>80%), satellite AOD column extinction != surface PM2.5, and statistical forecaster relying on trailing 36h trends rather than NWP physics.
12. **Security weaknesses?** In-memory rate limiter/cache is per-process (needs Redis for multi-instance), and interactive Google Auth popup E2E tests were not run in headless CLI.
13. **Original AIRAWARE vision preserved?** Yes — Cloud Dynasty identity, 8 mandatory features, citizen sensor ownership, and *"Make environmental intelligence accessible to everyone"* remain central.
