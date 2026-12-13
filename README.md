# 🚀 AIRAWARE

**Citizen-Owned Open Environmental Intelligence Network · by Cloud Dynasty**  
*Beyond Boundaries. Beyond Time.*

---

## 📌 What is this project?

**AIRAWARE** is an open-source, citizen-owned environmental intelligence platform by **Cloud Dynasty**. It helps developers, researchers, and everyday communities monitor live air quality (PM2.5, PM10, US/EU AQI, NO₂, O₃, SO₂, CO), surface weather, satellite aerosol columns, and statistical pollution forecasts through an interactive geospatial dashboard and an open REST API — without requiring any hardware to get started.

---

## 🎯 Problem Statement

Many users, communities, and developers face challenges such as:

- Regulatory air-quality monitoring stations are expensive and unevenly distributed across cities and regions.
- Communities lack hyper-local, transparent environmental data and clear explanations of measurement uncertainty.
- Raw environmental APIs, meteorological variables, and satellite aerosol layers are fragmented across disconnected providers.
- Citizen-operated low-cost sensors often lack standardized provenance, calibration metadata, and quality scoring.

---

## ✨ Features

1. **Live Air Quality Map** — Interactive dark Leaflet map with city/coordinate search, node provenance filters (`Community Sensors`, `Demo Reference`), NASA GIBS satellite layers, spatial plume radius toggle, and regional city comparisons.
2. **PM2.5 / PM10 Analytics** — Live pollutant cards, US EPA AQI conversion, automated data-quality confidence scoring (0–100), summary statistics (`min`, `median`, `mean`, `max`, `missingCount`), and Pearson weather correlations.
3. **Historical Charts** — Interactive Chart.js time-series (`48h`, `96h`, `120h`) with PM2.5, PM10, dual-axis wind/humidity overlays, and honest missing-data gaps (`spanGaps: false`).
4. **Open Environmental API (`/api/v1/*`)** — Versioned, CORS-enabled REST endpoints (`/airquality`, `/weather`, `/forecast`, `/predict`, `/satellite`, `/compare`, `/locations`, `/metrics`, `/health`, `/openapi.json`) with sliding-window rate limiting (`120 req/min/IP`) and TTL caching.
5. **Weather Monitoring** — Real-time and hourly temperature, relative humidity, wind speed/direction, surface pressure, cloud cover, precipitation, and shortwave solar radiation.
6. **AI Pollution Prediction** — Damped-trend + 24h diurnal harmonic PM2.5/PM10 24h forecasting with 90% confidence bands, residual RMSE, and rolling Z-score anomaly detection (`|z| >= 2.0`).
7. **Community Sensor Registration** — Google Sign-In + Firebase Firestore registry for citizen-owned ESP32 nodes, immutable observation logs, contribution history, and zero-trust security rules (`firestore.rules`).
8. **Satellite Data Integration** — NASA GIBS MODIS Terra Aerosol (~10 km) and VIIRS True Color (~375 m) tile overlays with CAMS AOD 550 nm, mineral dust, UV index, and explicit non-PM2.5 scientific disclosures.

---

## 🛠️ Tech Stack

- **Backend & API Gateway:** Node.js, Express (`server.js`), modular Layer 02 provider adapters (`src/adapters/*`), sliding-window rate limiter (`src/middleware/rateLimiter.js`), telemetry (`src/services/apiTelemetry.js`)
- **Frontend & Visualization:** HTML5, CSS3 (Cloud Dynasty Celestial Sovereignty tokens), Vanilla JavaScript (`js/app.js`), Leaflet, Chart.js
- **Shared Science Engine:** UMD JavaScript module (`js/data.js`) running identically in browser and Node.js
- **Auth & Persistence:** Firebase Authentication (Google) & Cloud Firestore (`js/firebase-client.js`, `firebase-blueprint.json`, `firestore.rules`)
- **External Open Datasets:** Open-Meteo Air Quality (CAMS), Open-Meteo Weather & Geocoding, NASA GIBS EOSDIS WMTS
- **Testing & Security Linting:** Node.js unit test suite (`tests/test_aqi.js`), ESLint with `@firebase/eslint-plugin-security-rules`

---

## 📥 Installation

```bash
# 1. Clone the repository
git clone https://github.com/Vedrathod21/airaware.git
cd airaware

# 2. Install dependencies
npm install

# 3. Verify syntax, Firestore rules lint, and unit tests
npm run build
npm run lint
npm test

# 4. Start the server (http://localhost:3000)
npm start
```

---

## 🚀 How to Use

1. Start the server with `npm start` and open `http://localhost:3000`.
2. Search any global city or coordinates (`lat,lon`) in **Location Intelligence** to inspect AQI, pollutants, weather telemetry, and quality scores.
3. Explore **Live Environmental & Satellite Map** to filter community vs. demo nodes and toggle NASA MODIS/VIIRS satellite overlays or plume radii.
4. Use **Historical Trends & AI Pollution Prediction** to switch time windows (`48h`, `96h`, `120h`), overlay wind/humidity correlations, and compare two cities side-by-side.
5. Sign in with Google under **Community Sensor Network** to register ESP32 nodes, submit calibrated readings, and view contribution history.
6. Test any endpoint directly in the **Open Environmental API** explorer or view `/api/v1/openapi.json`.

---

## 🏗️ Project Architecture

The project follows a modular, 10-layer open environmental architecture documented in detail under `docs/`:

- **Input Layer:** Browser dashboard events, REST queries (`/api/v1/*`), Open-Meteo Air Quality/Weather/Geocoding APIs, NASA GIBS WMTS tiles, and authenticated community sensor submissions (plus Phase 2 ESP32 MQTT contract).
- **Processing Layer:** `src/adapters/openMeteoAdapter.js` (bounded 10s timeouts, transient retry, 5-minute TTL cache), `src/adapters/nasaGibsAdapter.js`, `src/adapters/firestoreSensorAdapter.js`, `src/middleware/rateLimiter.js` (`120 req/min/IP`), and `src/services/apiTelemetry.js`.
- **Logic Layer:** `js/data.js` UMD science engine computing US EPA AQI breakpoints, 0–100 QA/QC confidence scores (RH drift & physical ratio checks), summary statistics, Pearson weather correlations, damped-trend + diurnal forecasting, and Z-score anomaly detection, paired with zero-trust `firestore.rules`.
- **Output Layer:** Cloud Dynasty UI (`index.html`, `css/styles.css`, `js/app.js`), Leaflet dark geospatial maps, Chart.js analytics, CORS-enabled JSON REST responses with `X-RateLimit-*` headers, and OpenAPI 3.0.3 documentation.

For full specifications, see:
- [`docs/TECHNICAL_ARCHITECTURE.md`](docs/TECHNICAL_ARCHITECTURE.md)
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)
- [`docs/DATA_GOVERNANCE_DOCUMENTATION.md`](docs/DATA_GOVERNANCE_DOCUMENTATION.md)
- [`docs/SECURITY_AUDIT_REPORT.md`](docs/SECURITY_AUDIT_REPORT.md)
- [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md)
- [`docs/DEVELOPMENT_ROADMAP.md`](docs/DEVELOPMENT_ROADMAP.md)
- [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md)
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md)

---

## 💡 Why use this project?

- **$0 Hardware-Free Starting Point:** Immediately runs on open public datasets while remaining ready for Phase 2 ESP32 hardware sensors.
- **Radical Scientific Honesty:** Explicitly separates `community_measured`, `public_model_estimate`, `satellite_estimated`, `ai_statistical_forecast`, and `simulated` data—never equating satellite AOD with ground PM2.5 or claiming non-regulatory data is regulatory-grade.
- **Zero-Trust Security & Modularity:** Includes ESLint-verified Firestore rules, PII isolation, rate limiting, and replaceable provider adapters.

---

## ❓ Frequently Asked Questions (FAQ)

### What is this project?
AIRAWARE is a citizen-owned, open environmental intelligence dashboard and REST API platform combining public atmospheric datasets, satellite columns, statistical pollution forecasting, and community sensor registration.

### Is this project free?
Yes. AIRAWARE is open-source and uses free public environmental data endpoints (Open-Meteo and NASA GIBS) so anyone can run it at zero hardware or API-key cost.

### How can I install it?
Clone the repository, run `npm install`, optionally run `npm test` and `npm run lint`, and launch with `npm start` on port `3000`.

### Can developers contribute?
Yes! Contributions across backend adapters, scientific QA/QC, frontend UX, documentation, and tests are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

### Is it suitable for beginners?
Yes. The codebase uses clean, modular Node.js/Express and vanilla JavaScript with zero complex build toolchains, clear comments, and a full [`FAQ.md`](FAQ.md).

---

## 🤝 Contributing

Contributions are warmly welcomed! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request, and run `npm test` and `npm run lint` to verify your changes.

---

## 🐛 Issues and Feedback

Found a bug or have an idea to improve AIRAWARE? Open an issue using our structured template at [`.github/ISSUE_TEMPLATE/bug_report.md`](.github/ISSUE_TEMPLATE/bug_report.md).

---

## 📄 License

This project is released as open-source software by **Cloud Dynasty · AIRAWARE** (Rathod Ved Manishkumar — see [`AUTHOR/ABOUT.md`](AUTHOR/ABOUT.md)). Third-party atmospheric datasets (Open-Meteo, NASA GIBS EOSDIS, OpenStreetMap/CARTO) remain subject to their respective open data terms.

---

## ⭐ Support

If you find AIRAWARE valuable, please star the repository, share it with citizen scientists and environmental researchers, and contribute local observations or improvements!

> **Scientific & Medical Disclaimer:** AIRAWARE provides environmental information for awareness and research only. It is **not** a regulatory monitoring network or medical device. Always consult official government environmental agencies for health-critical decisions.
