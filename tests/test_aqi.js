/**
 * AIRAWARE Unit Tests — AQI, Data Quality, Forecasting & Anomaly Detection
 * Run: node tests/test_aqi.js
 */

const assert = require("assert");
const {
  getAqiCategory,
  pm25ToAqi,
  computeDataQualityScore,
  forecastPollutantSeries,
  detectPollutantAnomalies,
  computeSeriesStatistics,
  computePearsonCorrelation
} = require("../js/data.js");
const nasaGibs = require("../src/adapters/nasaGibsAdapter.js");
const openMeteo = require("../src/adapters/openMeteoAdapter.js");
const { createRateLimiter } = require("../src/middleware/rateLimiter.js");
const { apiTelemetryMiddleware, getTelemetrySnapshot } = require("../src/services/apiTelemetry.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log("  ✓", name);
    passed++;
  } catch (e) {
    console.error("  ✗", name, "—", e.message);
    failed++;
  }
}

console.log("\nAIRAWARE Scientific, Adapter & Gateway Tests\n");

test("Good category for AQI 30", () => {
  const c = getAqiCategory(30);
  assert.strictEqual(c.label, "Good");
});

test("Moderate category for AQI 75", () => {
  const c = getAqiCategory(75);
  assert.strictEqual(c.label, "Moderate");
});

test("Unhealthy for Sensitive for AQI 120", () => {
  const c = getAqiCategory(120);
  assert.strictEqual(c.label, "Unhealthy for Sensitive Groups");
});

test("Hazardous for very high AQI", () => {
  const c = getAqiCategory(450);
  assert.strictEqual(c.label, "Hazardous");
});

test("pm25ToAqi returns null for invalid", () => {
  assert.strictEqual(pm25ToAqi(null), null);
  assert.strictEqual(pm25ToAqi("abc"), null);
});

test("pm25ToAqi low concentration maps into Good range", () => {
  const aqi = pm25ToAqi(8);
  assert.ok(aqi >= 0 && aqi <= 50, "expected 0-50, got " + aqi);
});

test("pm25ToAqi moderate concentration maps into Moderate range", () => {
  const aqi = pm25ToAqi(25);
  assert.ok(aqi > 50 && aqi <= 100, "expected 51-100, got " + aqi);
});

test("pm25ToAqi high concentration maps into Unhealthy+ range", () => {
  const aqi = pm25ToAqi(100);
  assert.ok(aqi > 150, "expected >150, got " + aqi);
});

test("computeDataQualityScore rewards co-located calibration and flags high RH", () => {
  const good = computeDataQualityScore({
    calibrationStatus: "co_located",
    dataProvenance: "community_measured",
    pm25: 25,
    pm10: 45,
    humidity: 55
  });
  const flagged = computeDataQualityScore({
    calibrationStatus: "uncalibrated",
    dataProvenance: "community_measured",
    pm25: 50,
    pm10: 30,
    humidity: 88
  });
  assert.ok(good.score >= 80, "expected >= 80, got " + good.score);
  assert.ok(flagged.score < good.score);
  assert.ok(flagged.flags.length >= 2);
});

test("forecastPollutantSeries detects upward trend and bounds uncertainty", () => {
  const rising = Array.from({ length: 24 }, (_, i) => 20 + i * 1.5);
  const res = forecastPollutantSeries(rising, 12);
  assert.strictEqual(res.trendDirection, "rising");
  assert.strictEqual(res.predictions.length, 12);
  assert.ok(res.predictions[0].upper >= res.predictions[0].predicted);
  assert.ok(res.predictions[0].predicted >= res.predictions[0].lower);
});

test("detectPollutantAnomalies catches sharp pollution spike", () => {
  const series = [22, 24, 23, 25, 21, 23, 24, 22, 23, 145, 24, 22];
  const anomalies = detectPollutantAnomalies(series, [], 2.0);
  assert.ok(anomalies.length >= 1, "expected anomaly spike detection");
  assert.strictEqual(anomalies[0].value, 145);
  assert.strictEqual(anomalies[0].direction, "spike");
});

test("computeSeriesStatistics handles missing values and computes min/max/mean/median", () => {
  const stats = computeSeriesStatistics([10, null, 20, undefined, 30, 40, ""]);
  assert.strictEqual(stats.count, 4);
  assert.strictEqual(stats.missingCount, 3);
  assert.strictEqual(stats.min, 10);
  assert.strictEqual(stats.max, 40);
  assert.strictEqual(stats.mean, 25);
  assert.strictEqual(stats.median, 25);
  assert.ok(stats.stdDev > 0);
});

test("computePearsonCorrelation detects inverse wind-PM2.5 relationship and insufficient data", () => {
  const pm = [80, 65, 50, 40, 25, 18, 12];
  const wind = [3, 6, 9, 12, 16, 20, 24];
  const res = computePearsonCorrelation(pm, wind);
  assert.strictEqual(res.n, 7);
  assert.ok(res.r < -0.9, "expected strong negative r, got " + res.r);
  assert.strictEqual(res.strength, "strong");

  const small = computePearsonCorrelation([10, 20], [1, 2]);
  assert.strictEqual(small.r, null);
  assert.strictEqual(small.strength, "insufficient_data");
});

test("nasaGibsAdapter provides scientific resolution/limitation metadata and AOD classification", () => {
  const layers = nasaGibs.getGibsLayers("2026-12-12");
  assert.strictEqual(layers.length, 2);
  assert.ok(layers[0].limitations.includes("not surface PM2.5"));
  assert.ok(layers[0].tileUrl.includes("2026-12-12"));
  assert.strictEqual(nasaGibs.classifyAodColumn(0.08), "Clear Atmospheric Column");
  assert.strictEqual(nasaGibs.classifyAodColumn(0.28), "Moderate Aerosol Loading");
  assert.strictEqual(nasaGibs.classifyAodColumn(0.55), "Heavy Aerosol / Haze Plume");
  assert.strictEqual(nasaGibs.classifyAodColumn(1.1), "Extreme Aerosol Optical Extinction");
  assert.strictEqual(nasaGibs.classifyAodColumn(null), "Unavailable");
});

test("openMeteoAdapter parseCoords validates geographic bounds", () => {
  assert.deepStrictEqual(openMeteo.parseCoords("28.61", "77.21"), { lat: 28.61, lon: 77.21 });
  assert.strictEqual(openMeteo.parseCoords("95", "77"), null);
  assert.strictEqual(openMeteo.parseCoords("28", "-181"), null);
  assert.strictEqual(openMeteo.parseCoords("", "77"), null);
});

test("createRateLimiter sets headers and enforces 429 when limit exceeded", () => {
  const limiter = createRateLimiter({ windowMs: 60000, maxRequests: 2 });
  const makeRes = () => {
    const headers = {};
    let statusCode = 200;
    let body = null;
    return {
      headers,
      get statusCode() { return statusCode; },
      get body() { return body; },
      setHeader(k, v) { headers[k] = v; },
      status(code) { statusCode = code; return this; },
      json(payload) { body = payload; return this; }
    };
  };

  let nextCalls = 0;
  const req = { ip: "127.0.0.99" };

  const r1 = makeRes();
  limiter(req, r1, () => nextCalls++);
  const r2 = makeRes();
  limiter(req, r2, () => nextCalls++);
  const r3 = makeRes();
  limiter(req, r3, () => nextCalls++);

  assert.strictEqual(nextCalls, 2);
  assert.strictEqual(r1.headers["X-RateLimit-Limit"], "2");
  assert.strictEqual(r1.headers["X-RateLimit-Remaining"], "1");
  assert.strictEqual(r2.headers["X-RateLimit-Remaining"], "0");
  assert.strictEqual(r3.statusCode, 429);
  assert.strictEqual(r3.body.error, "Rate limit exceeded");
});

test("apiTelemetryMiddleware tracks finished responses", () => {
  let finishCb = null;
  const req = { method: "GET", path: "/api/v1/health" };
  const res = {
    statusCode: 200,
    on(evt, cb) { if (evt === "finish") finishCb = cb; }
  };
  let nextCalled = false;
  apiTelemetryMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
  assert.ok(typeof finishCb === "function");
  finishCb();
  const snap = getTelemetrySnapshot();
  assert.ok(snap.totalRequests >= 1);
  assert.ok(snap.endpoints["GET /api/v1/health"].count >= 1);
});

console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
