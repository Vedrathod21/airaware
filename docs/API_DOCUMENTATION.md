# AIRAWARE — Open Environmental API Documentation

**Base Path:** `/api/v1`  
**Specification Endpoint:** `GET /api/v1/openapi.json` (OpenAPI 3.0.3)  
**CORS:** Enabled (`Access-Control-Allow-Origin: *`, `GET, OPTIONS`)  
**Rate Limiting:** Sliding window of **120 requests / 60 seconds / IP** (`src/middleware/rateLimiter.js`). Every response includes:
- `X-RateLimit-Limit: 120`
- `X-RateLimit-Remaining`
- `X-RateLimit-Reset`
Excess requests return `HTTP 429` with `{ "error": "Rate limit exceeded", "retryAfterSeconds": <n> }`.

---

## Endpoints

### 1. `GET /api/v1/health`
Returns operational status, version, server timestamp, and upstream adapter cache stats (`entries`, `ttlSeconds`).

### 2. `GET /api/v1/metrics`
Returns in-memory API telemetry (`startedAt`, `totalRequests`, `totalErrors`, per-endpoint `count`, `errors`, `avgLatencyMs`, `lastStatus`, `lastCalledAt`) plus cache stats.

### 3. `GET /api/v1/airquality`
**Query Parameters:**
- `city` (string, e.g. `Delhi`) **or** `lat` & `lon` (WGS84 numbers)
- `pastDays` (integer `1..5`, default `2`)
- `forecastDays` (integer `1..5`, default `3`)

**Response Highlights:**
- `location`: resolved name, coordinates, timezone
- `airQuality`: `usAqi`, `europeanAqi`, `category`, `color`, `guidance`, `pm25`, `pm10`, `no2`, `o3`, `so2`, `co`
- `weather`: temperature, apparent temperature, humidity, wind speed/direction, pressure, cloud cover, precipitation, shortwave radiation
- `satelliteColumns`: `aerosolOpticalDepth550nm`, `mineralDustUgm3`, `uvIndex`, `columnClassification`, plus explicit non-equivalence scientific note
- `statistics`: `pm25` and `pm10` summary stats (`count`, `missingCount`, `min`, `max`, `mean`, `median`, `stdDev`) + `weatherCorrelations` (`pm25VsTemp`, `pm25VsHumidity`, `pm25VsWind` Pearson `r` & strength)
- `hourly` & `weatherHourly`: raw hourly arrays
- `provenance`: `dataProvenance: "public_model_estimate"`, `regulatoryGrade: false`, `qualityScore`, `qualityTier`, `flags`

### 4. `GET /api/v1/weather`
**Query Parameters:** `city` or `lat` & `lon`.  
Returns current and hourly meteorological parameters from Open-Meteo Weather Forecast API.

### 5. `GET /api/v1/forecast`
**Query Parameters:** `city` or `lat` & `lon`, `hours` (`6..120`, default `48`).  
Returns truncated hourly `{ time, pm25, pm10, usAqi }` series along with `statistics.pm25` and `statistics.pm10`.

### 6. `GET /api/v1/predict`
**Query Parameters:** `city` or `lat` & `lon`, `horizon` (`6..48`, default `24`).  
Runs the AIRAWARE Damped-Trend + Diurnal Harmonic forecaster (`forecastPollutantSeries`) and Rolling Z-Score outlier detector (`detectPollutantAnomalies`) strictly on past hourly observations up to `Date.now()`. Returns predictions with 90% confidence intervals (`lower`, `upper`), `trendDirection`, `slopePerHour`, `rmse`, `confidence`, `peakPredicted`, `peakPredictedAqi`, and `anomalies`.

### 7. `GET /api/v1/satellite`
**Query Parameters:** `city` or `lat` & `lon`.  
Returns CAMS aerosol column parameters (`aerosolOpticalDepth550nm`, `dustConcentrationUgm3`, `uvIndex`), `gibsLayers` (NASA GIBS `MODIS_Terra_Aerosol` and `VIIRS_SNPP_CorrectedReflectance_TrueColor` WMTS URLs + spatial/temporal resolution & cloud limitations), and an explicit scientific notice that AOD ≠ surface PM2.5.

### 8. `GET /api/v1/compare`
**Query Parameters:** `cityA` (default `Delhi`), `cityB` (default `London`).  
Resolves both cities in parallel and returns side-by-side US AQI, category, PM2.5, PM10, NO₂, O₃, AOD 550nm, temperature, humidity, wind speed, `stats24hPm25`, and `delta` (`pm25Diff`, `aqiDiff`).

### 9. `GET /api/v1/locations`
**Query Parameters:**
- `page` (default `1`), `limit` (`1..100`, default `50`)
- `provenance` (optional filter, e.g. `community_measured` or `simulated`)
- `bbox` (optional `minLat,minLon,maxLat,maxLon`)

Combines live public Firestore community sensors (`isPublic == true`, retrieved without PII) with reference simulated demo nodes, returning paginated results and `provenancePolicy`.
