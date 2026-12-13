# AIRAWARE — Global Evolution Roadmap & Cost Strategy

## Phase Matrix (Phases 1–6)

| Phase | Milestone | Status | Key Capabilities |
|---|---|---|---|
| **Phase 1** | Software-First MVP | **Completed** | Cloud Dynasty UI, Open-Meteo AQ/Weather search, Leaflet dark map, Chart.js PM2.5/PM10 charts, Open API v1 surface |
| **Phase 2** | Firebase Persistence & Security | **Completed** | Google Auth, Firestore Eight Pillars (`firestore.rules`), community sensor registration, reading logs, quality scoring |
| **Phase 3** | Global Modular Evolution | **Completed (Current)** | Layer 02 provider adapters (`openMeteoAdapter`, `nasaGibsAdapter`, `firestoreSensorAdapter`), sliding-window rate limiting, TTL caching, `/api/v1/metrics`, `/api/v1/compare`, pagination/bbox filters, weather correlations & dual-axis charts, sensor history viewer |
| **Phase 4** | Hardware & MQTT Ingestion | **Planned** | ESP32-S3 + PMS5003/SPS30 + BME280 firmware, EMQX MQTT broker, automated OTA calibration coefficients, OpenAQ v3 adapter |
| **Phase 5** | Distributed Time-Series & Spatial AI | **Planned** | TimescaleDB + PostGIS migration, Redis shared cache/rate-limiter, Sentinel-5P TROPOMI NO₂/CO layer, Spatio-temporal ML calibration |
| **Phase 6** | Global Citizen Infrastructure | **Planned** | Multi-region Kubernetes/Cloud Run edge nodes, public bulk Parquet data exports, developer API key portal |

---

## Feature Enhancement Priority Matrix (P0–P4)

- **P0 (Foundation & Security):** Zero-trust Firestore rules, explicit data provenance, non-regulatory disclaimers, adapter timeouts/retries — *Implemented*.
- **P1 (Core Intelligence):** Live AQ + Weather + Satellite AOD + Damped-Trend/Diurnal AI + Z-score anomalies + Rate Limiter — *Implemented*.
- **P2 (Analytics & Discovery):** Regional City Comparison (`/api/v1/compare`), Pearson weather correlations, paginated/bbox `/api/v1/locations`, reading history UI — *Implemented*.
- **P3 (Hardware & Federated Ingestion):** ESP32 MQTT bridge, automated co-location drift correction, OpenAQ/EPA reference station cross-validation — *Next*.
- **P4 (Planetary Scale):** TimescaleDB hypertables, Redis distributed cache, multi-lingual localized UI, mobile PWA offline field logging — *Future*.

---

## Resource & Cost Intelligence (Assumptions Documented)

- **Current Tier ($0 / Free Public Tier):** Express runs on a single Node.js container; Open-Meteo non-commercial/open endpoints and NASA GIBS WMTS tiles require zero paid API keys; Firebase Spark/Blaze free quotas cover initial community registry reads/writes; 5-minute TTL cache in `openMeteoAdapter.js` reduces upstream calls significantly.
- **Scale Trigger Thresholds:** When public API traffic exceeds ~100 req/min sustained across multiple replicas or sensor nodes exceed 5,000 active devices, provision Redis (cache/rate-limit) and TimescaleDB/PostGIS (as specified in `DATABASE_SCHEMA.md`) to keep Firestore read costs bounded.
