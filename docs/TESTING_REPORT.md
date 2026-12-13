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

## 3. Automated End-to-End Integration Suite (`npm run test:e2e`)

Command executed: `npm run test:e2e` (`node tests/e2e_test.js` against `http://127.0.0.1:3000`)  
**Result:** **15 passed, 0 failed** (Exit Code `0`)

| # | End-to-End Test Case | Status |
|---|---|---|
| 1 | Frontend HTML serves with Cloud Dynasty branding & all mandatory DOM IDs (`#cd-scroll-progress`, `.light-realm`, `#map-container`, `#pm-chart`, `#compare-results`, `#sensor-history-panel`, etc.) | Passed |
| 2 | Static frontend assets (`/css/styles.css`, `/js/data.js`, `/js/app.js`, `/js/firebase-client.js`) & `/firebase-applet-config.json` return `200` | Passed |
| 3 | Security boundary: `/server.js`, `/firestore.rules`, `/package.json`, and `/src/middleware/rateLimiter.js` return SPA HTML fallback and never leak code | Passed |
| 4 | `GET /api/v1/health` returns `operational` status & `X-RateLimit-Limit: 120` headers | Passed |
| 5 | `GET /api/v1/airquality?city=Delhi` returns live AQ, weather, stats, Pearson correlations, satellite scientific note & `regulatoryGrade: false` | Passed |
| 6 | `GET /api/v1/airquality?city=Jashodanagar` resolves sub-city neighborhood via Nominatim fallback | Passed |
| 7 | `GET /api/v1/airquality?lat=51.5074&lon=-0.1278` resolves coordinate lookup | Passed |
| 8 | `GET /api/v1/weather?lat=28.61&lon=77.21` returns current & hourly meteorological telemetry | Passed |
| 9 | `GET /api/v1/forecast?lat=28.61&lon=77.21&hours=24` returns 24h series & PM2.5 stats | Passed |
| 10 | `GET /api/v1/predict?lat=28.61&lon=77.21&horizon=24` returns 24h damped-trend predictions, 90% CI bounds & anomaly scan | Passed |
| 11 | `GET /api/v1/satellite?lat=28.61&lon=77.21` returns AOD column & 2 NASA GIBS layers with non-PM2.5 scientific notice | Passed |
| 12 | `GET /api/v1/compare?cityA=Delhi&cityB=London` returns side-by-side comparison & deltas | Passed |
| 13 | `GET /api/v1/locations` supports `page`, `limit`, `provenance` & `bbox` filters with zero PII (`email`/`ownerUid` omitted) | Passed |
| 14 | `GET /api/v1/openapi.json` (OpenAPI 3.0.3, 9 paths) & `GET /api/v1/metrics` telemetry return valid JSON | Passed |
| 15 | Negative inputs (`GET /api/v1/airquality` without params -> `400`; unknown place -> `404`) return clean JSON errors | Passed |

---

## 4. Untested / Manual Verification Scope

- **Interactive Browser Google Sign-In (`signInWithPopup`) & Live Firestore Client Writes:** Not executed in this headless CLI verification session because Google OAuth popup authentication requires interactive browser user consent. Firestore security rules are verified statically and deployed to `gen-lang-client-0877435925`.
