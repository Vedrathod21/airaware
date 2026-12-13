# 🧑‍🔬 Frequently Asked Questions (FAQ) — AIRAWARE

---

## General Questions

### What is AIRAWARE?
**AIRAWARE** (*Cloud Dynasty × AIRAWARE*) is a citizen-owned, open environmental intelligence platform that brings together live air quality (PM2.5, PM10, AQI, trace gases), surface weather telemetry, NASA GIBS satellite aerosol layers, statistical pollution forecasting, community sensor registration, and an open REST API in one accessible web platform.

### Why was this project created?
Official environmental monitoring stations are costly and unevenly distributed, leaving many neighborhoods without accessible local air-quality insights. AIRAWARE was created to make environmental intelligence accessible to everyone—starting with a $0 software-first dashboard backed by open public datasets and evolving toward citizen-owned ESP32 sensor networks.

### Who can use this project?
- **Everyday citizens & communities** checking local air quality, health guidance, and weather dispersion trends.
- **Researchers & educators** analyzing PM2.5/PM10 statistics, weather correlations, and satellite aerosol columns.
- **Developers** integrating the CORS-enabled `/api/v1/*` Open Environmental REST API.
- **Citizen scientists & makers** registering low-cost ESP32 particulate sensor nodes and tracking calibration quality scores.

---

## Installation Questions

### How do I install this project?
1. Clone the repository and enter the project folder.
2. Run `npm install` to install Express and lint dependencies.
3. Run `npm test` and `npm run lint` to verify unit tests and Firestore security rules.
4. Run `npm start` and open `http://localhost:3000` in your browser.

### What are the requirements?
- **Node.js v20+** (or v22+) with built-in `fetch` and `AbortSignal.timeout`.
- **Internet access** for live Open-Meteo datasets, Leaflet/CARTO basemaps, NASA GIBS WMTS tiles, and Firebase services.
- **Optional (for community sensor writes):** A Google account verified with Firebase Authentication configured in `/firebase-applet-config.json`. No physical sensor hardware is required to run the dashboard.

---

## Technical Questions

### Which technologies are used?
- **Backend:** Node.js + Express (`server.js`), modular provider adapters (`src/adapters/`), sliding-window rate limiting (`src/middleware/rateLimiter.js`), and API telemetry (`src/services/apiTelemetry.js`).
- **Frontend:** Semantic HTML5, Cloud Dynasty CSS (`css/styles.css`), Vanilla JS (`js/app.js`), Leaflet, and Chart.js.
- **Shared Scientific Engine:** `js/data.js` (UMD module shared across server and browser).
- **Database & Auth:** Firebase Authentication + Cloud Firestore (`js/firebase-client.js`, `firebase-blueprint.json`, `firestore.rules`).

### Can I modify the source code?
Yes. The codebase is modular so you can swap or add Layer 02 environmental data providers under `src/adapters/`, extend scientific models in `js/data.js`, or customize UI modules without rewriting the platform. Please follow [`CONTRIBUTING.md`](CONTRIBUTING.md).

### Does it support APIs?
Yes. AIRAWARE exposes a versioned, CORS-enabled REST API under `/api/v1/*`—including `/api/v1/airquality`, `/api/v1/weather`, `/api/v1/forecast`, `/api/v1/predict`, `/api/v1/satellite`, `/api/v1/compare`, `/api/v1/locations`, `/api/v1/metrics`, `/api/v1/health`, and `/api/v1/openapi.json` (OpenAPI 3.0.3). Full details are in [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md).

---

## Contribution Questions

### How can I contribute?
1. Read [`CONTRIBUTING.md`](CONTRIBUTING.md).
2. Fork the repository, create a feature branch, make clean changes, and run `npm test` and `npm run lint`.
3. Submit a clear Pull Request explaining the problem solved and any scientific or security considerations.

### How can I report bugs?
Use the structured GitHub Issue Template in [`.github/ISSUE_TEMPLATE/bug_report.md`](.github/ISSUE_TEMPLATE/bug_report.md) with clear reproduction steps, environment details, and logs.

---

## Support

- Explore [`docs/`](docs/TECHNICAL_ARCHITECTURE.md) for architecture, database schema, security audit, and deployment guides.
- Open a GitHub Issue on `Vedrathod21/airaware` for bugs, questions, or collaboration ideas.
- Connect with the author via [`AUTHOR/ABOUT.md`](AUTHOR/ABOUT.md).
