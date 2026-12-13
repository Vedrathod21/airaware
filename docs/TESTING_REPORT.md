# AIRAWARE — Executed Testing & Verification Report

**Test Date:** 2026-12-13  
**Runtime:** Node.js Express Server on `http://127.0.0.1:3000`

---

## 1. Automated Unit Tests (`npm test`)

Command executed: `npm test` (`node tests/test_aqi.js`)  
**Result:** **17 passed, 0 failed** (Exit Code `0`)

| # | Test Case | Status |
|---|---|---|
| 1 | Good category for AQI 30 | Passed |
| 2 | Moderate category for AQI 75 | Passed |
| 3 | Unhealthy for Sensitive for AQI 120 | Passed |
| 4 | Hazardous for very high AQI | Passed |
| 5 | `pm25ToAqi` returns null for invalid | Passed |
| 6 | `pm25ToAqi` low concentration maps into Good range | Passed |
| 7 | `pm25ToAqi` moderate concentration maps into Moderate range | Passed |
| 8 | `pm25ToAqi` high concentration maps into Unhealthy+ range | Passed |
| 9 | `computeDataQualityScore` rewards co-located calibration and flags high RH | Passed |
| 10 | `forecastPollutantSeries` detects upward trend and bounds uncertainty | Passed |
| 11 | `detectPollutantAnomalies` catches sharp pollution spike | Passed |
| 12 | `computeSeriesStatistics` handles missing values and computes min/max/mean/median | Passed |
| 13 | `computePearsonCorrelation` detects inverse wind-PM2.5 relationship and insufficient data | Passed |
| 14 | `nasaGibsAdapter` provides scientific resolution/limitation metadata and AOD classification | Passed |
| 15 | `openMeteoAdapter.parseCoords` validates geographic bounds | Passed |
| 16 | `createRateLimiter` sets headers and enforces 429 when limit exceeded | Passed |
| 17 | `apiTelemetryMiddleware` tracks finished responses | Passed |

---

## 2. Syntax & Security Rules Linting (`npm run build` & `npm run lint`)

Executed `node --check` on:
- `server.js`, `js/app.js`, `js/data.js`, `src/adapters/openMeteoAdapter.js`, `src/adapters/nasaGibsAdapter.js`, `src/adapters/firestoreSensorAdapter.js`, `src/middleware/rateLimiter.js`, `src/services/apiTelemetry.js`, `tests/test_aqi.js`
- Executed `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`)

**Result:** Exit Code `0` (zero syntax errors, zero Firestore rules lint warnings/errors).

---

## 3. Live HTTP Endpoint & Static Asset Verification

All routes tested against live Express server (`127.0.0.1:3000`):

| Method & Path | HTTP Status | Observed Verification Output |
|---|---|---|
| `GET /` | `200` | `26,676` bytes HTML (`index.html`) |
| `GET /css/styles.css` | `200` | `20,867` bytes CSS |
| `GET /js/app.js` | `200` | `37,987` bytes JS |
| `GET /js/data.js` | `200` | `14,463` bytes JS |
| `GET /js/firebase-client.js` | `200` | `11,155` bytes ESM JS |
| `GET /firebase-applet-config.json` | `200` | `556` bytes Firebase client config |
| `GET /api/v1/health` | `200` | `status=operational`, `version=1.1.0`, `X-RateLimit-Remaining: 119` |
| `GET /api/v1/airquality?city=Delhi` | `200` | Resolved Delhi, India; US AQI `154`, PM2.5 mean `69.5`, wind correlation `r=-0.573` |
| `GET /api/v1/weather?lat=28.61&lon=77.21` | `200` | Live weather returned (`tempC=13.7`, `wind=4.4`) |
| `GET /api/v1/forecast?lat=28.61&lon=77.21&hours=24` | `200` | `24` hourly observations + summary stats |
| `GET /api/v1/predict?lat=28.61&lon=77.21&horizon=24` | `200` | `24` hourly predictions + `1` Z-score anomaly detected |
| `GET /api/v1/satellite?lat=28.61&lon=77.21` | `200` | `AOD=0.26`, `2` NASA GIBS layer descriptors |
| `GET /api/v1/compare?cityA=Delhi&cityB=London` | `200` | Side-by-side comparison (`pm25Diff=54.1`) |
| `GET /api/v1/locations?limit=5&page=1` | `200` | `count=5`, `total=8`, `page=1` |
| `GET /api/v1/locations?provenance=simulated&bbox=0,0,60,150` | `200` | `count=5`, `total=5` |
| `GET /api/v1/openapi.json` | `200` | OpenAPI `3.0.3`, `9` documented paths |
| `GET /api/v1/metrics` | `200` | Telemetry snapshot (`totalRequests=11`, `totalErrors=0`) |
| `GET /server.js` | `200` | Returns SPA HTML fallback (does **not** expose `server.js` source) |
| `GET /api/v1/airquality` (no params) | `400` | `{"error":"Provide either lat & lon or city query parameter"}` |

---

## 4. Untested / Manual Verification Scope

- **Interactive Browser Google Sign-In (`signInWithPopup`) & Live Firestore Client Writes:** Not executed in this headless CLI verification session because Google OAuth popup authentication requires interactive browser user consent. Firestore security rules are verified statically and deployed to `gen-lang-client-0877435925`.
