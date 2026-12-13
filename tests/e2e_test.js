/**
 * AIRAWARE End-to-End Verification Suite
 * Verifies live HTTP server routes, frontend HTML/CSS/JS assets & DOM IDs,
 * geocoding (city, neighborhood fallback, coords), air quality, weather,
 * forecast, AI predict, satellite, comparison, locations filtering, telemetry,
 * rate-limit headers, and security boundary checks.
 *
 * Run against running server (default http://127.0.0.1:3000):
 *   node tests/e2e_test.js
 */

const assert = require("assert");

const BASE_URL = process.env.AIRAWARE_BASE_URL || "http://127.0.0.1:3000";

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log("  ✓", name);
    passed++;
  } catch (err) {
    console.error("  ✗", name, "—", err.message);
    failed++;
  }
}

async function fetchJson(route) {
  const res = await fetch(BASE_URL + route);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Expected JSON from ${route}, got HTTP ${res.status}: ${text.slice(0, 120)}`);
  }
  return { res, json };
}

(async () => {
  console.log(`\nAIRAWARE End-to-End Test Suite (${BASE_URL})\n`);

  await test("Frontend HTML serves with Cloud Dynasty branding & all mandatory DOM IDs", async () => {
    const res = await fetch(`${BASE_URL}/`);
    assert.strictEqual(res.status, 200);
    const html = await res.text();
    const requiredIds = [
      "cd-scroll-progress",
      "dashboard",
      "search-section",
      "location-input",
      "search-btn",
      "current-panel",
      "map",
      "map-container",
      "analytics",
      "pm-chart",
      "compare-city-a",
      "compare-city-b",
      "compare-btn",
      "compare-results",
      "sensors",
      "register-sensor-form",
      "submit-reading-form",
      "registry-tbody",
      "sensor-history-panel",
      "api",
      "api-response-output",
      "about"
    ];
    for (const id of requiredIds) {
      assert.ok(html.includes(`id="${id}"`), `Missing DOM id="${id}"`);
    }
    assert.ok(html.includes("light-realm"), "Missing Cloud Dynasty Light Realm contrast section");
    assert.ok(html.includes("CLOUD DYNASTY"), "Missing Cloud Dynasty footer/branding");
  });

  await test("Static frontend assets & Firebase client config return 200", async () => {
    const assets = [
      ["/css/styles.css", "text/css"],
      ["/js/data.js", "javascript"],
      ["/js/app.js", "javascript"],
      ["/js/firebase-client.js", "javascript"],
      ["/firebase-applet-config.json", "application/json"]
    ];
    for (const [assetPath, expectedType] of assets) {
      const res = await fetch(`${BASE_URL}${assetPath}`);
      assert.strictEqual(res.status, 200, `${assetPath} returned ${res.status}`);
      const ct = res.headers.get("content-type") || "";
      assert.ok(ct.includes(expectedType), `${assetPath} unexpected content-type: ${ct}`);
    }
  });

  await test("Security boundary: server.js, firestore.rules, and package.json are not leaked over HTTP", async () => {
    for (const sensitive of ["/server.js", "/firestore.rules", "/package.json", "/src/middleware/rateLimiter.js"]) {
      const res = await fetch(`${BASE_URL}${sensitive}`);
      const body = await res.text();
      assert.ok(body.includes("<!DOCTYPE html>"), `${sensitive} did not fall back to SPA HTML`);
      assert.ok(!body.includes("express()"), `${sensitive} leaked server code`);
    }
  });

  await test("GET /api/v1/health returns operational status & rate-limit headers", async () => {
    const { res, json } = await fetchJson("/api/v1/health");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(json.status, "operational");
    assert.strictEqual(res.headers.get("x-ratelimit-limit"), "120");
    assert.ok(Number(res.headers.get("x-ratelimit-remaining")) >= 0);
  });

  await test("GET /api/v1/airquality?city=Delhi returns live AQ, weather, stats, correlations & provenance", async () => {
    const { res, json } = await fetchJson("/api/v1/airquality?city=Delhi");
    assert.strictEqual(res.status, 200);
    assert.ok(json.location.name.toLowerCase().includes("delhi"));
    assert.strictEqual(typeof json.airQuality.usAqi, "number");
    assert.strictEqual(typeof json.weather.temperatureC, "number");
    assert.ok(json.statistics.pm25.count > 0);
    assert.ok("pm25VsWind" in json.statistics.weatherCorrelations);
    assert.strictEqual(json.provenance.regulatoryGrade, false);
    assert.ok(json.satelliteColumns.scientificNote.includes("not equivalent"));
  });

  await test("GET /api/v1/airquality?city=Jashodanagar resolves sub-city neighborhood via Nominatim fallback", async () => {
    const { res, json } = await fetchJson("/api/v1/airquality?city=Jashodanagar");
    assert.strictEqual(res.status, 200);
    assert.ok(json.location.latitude > 22 && json.location.latitude < 24);
    assert.ok(json.location.longitude > 72 && json.location.longitude < 73);
    assert.strictEqual(typeof json.airQuality.pm25, "number");
  });

  await test("GET /api/v1/airquality?lat=51.5074&lon=-0.1278 resolves coordinate lookup", async () => {
    const { res, json } = await fetchJson("/api/v1/airquality?lat=51.5074&lon=-0.1278");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(json.location.latitude, 51.5074);
    assert.strictEqual(json.location.longitude, -0.1278);
  });

  await test("GET /api/v1/weather returns current & hourly meteorological data", async () => {
    const { res, json } = await fetchJson("/api/v1/weather?lat=28.61&lon=77.21");
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(json.hourly.time) && json.hourly.time.length > 0);
    assert.strictEqual(json.provenance.regulatoryGrade, false);
  });

  await test("GET /api/v1/forecast returns bounded hourly series & statistics", async () => {
    const { res, json } = await fetchJson("/api/v1/forecast?lat=28.61&lon=77.21&hours=24");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(json.hoursReturned, 24);
    assert.strictEqual(json.series.length, 24);
    assert.strictEqual(json.statistics.pm25.count, 24);
  });

  await test("GET /api/v1/predict returns 24h statistical forecast, 90% CI bounds & anomaly scan", async () => {
    const { res, json } = await fetchJson("/api/v1/predict?lat=28.61&lon=77.21&horizon=24");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(json.pm25.predictions.length, 24);
    const first = json.pm25.predictions[0];
    assert.ok(first.upper >= first.predicted && first.predicted >= first.lower);
    assert.ok(Array.isArray(json.pm25.anomalies));
    assert.strictEqual(json.provenance.dataProvenance, "ai_statistical_forecast");
  });

  await test("GET /api/v1/satellite returns AOD column & NASA GIBS WMTS layers with scientific disclaimer", async () => {
    const { res, json } = await fetchJson("/api/v1/satellite?lat=28.61&lon=77.21");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(json.gibsLayers.length, 2);
    assert.ok(json.provenance.scientificNotice.includes("never be treated as a direct ground-level PM2.5"));
  });

  await test("GET /api/v1/compare compares two cities side-by-side", async () => {
    const { res, json } = await fetchJson("/api/v1/compare?cityA=Delhi&cityB=London");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(json.comparison.length, 2);
    assert.strictEqual(typeof json.delta.pm25Diff, "number");
  });

  await test("GET /api/v1/locations supports pagination, provenance & bbox filters without PII", async () => {
    const p1 = await fetchJson("/api/v1/locations?page=1&limit=4");
    assert.strictEqual(p1.res.status, 200);
    assert.strictEqual(p1.json.count, 4);
    assert.ok(p1.json.total >= 8);
    for (const loc of p1.json.locations) {
      assert.strictEqual(loc.regulatoryGrade, false);
      assert.strictEqual(loc.email, undefined);
      assert.strictEqual(loc.ownerUid, undefined);
    }

    const filtered = await fetchJson("/api/v1/locations?provenance=simulated&bbox=0,0,60,150");
    assert.strictEqual(filtered.res.status, 200);
    assert.ok(filtered.json.count >= 1);
    for (const loc of filtered.json.locations) {
      assert.strictEqual(loc.dataProvenance, "simulated");
      assert.ok(loc.lat >= 0 && loc.lat <= 60 && loc.lon >= 0 && loc.lon <= 150);
    }
  });

  await test("GET /api/v1/openapi.json & /api/v1/metrics return valid specs and telemetry", async () => {
    const spec = await fetchJson("/api/v1/openapi.json");
    assert.strictEqual(spec.res.status, 200);
    assert.strictEqual(spec.json.openapi, "3.0.3");
    assert.ok(Object.keys(spec.json.paths).length >= 9);

    const metrics = await fetchJson("/api/v1/metrics");
    assert.strictEqual(metrics.res.status, 200);
    assert.ok(metrics.json.telemetry.totalRequests >= 5);
  });

  await test("Negative inputs return clean 400 and 404 JSON error responses", async () => {
    const missing = await fetchJson("/api/v1/airquality");
    assert.strictEqual(missing.res.status, 400);
    assert.ok(missing.json.error);

    const notFound = await fetchJson("/api/v1/airquality?city=zzzz_nonexistent_place_99999");
    assert.strictEqual(notFound.res.status, 404);
    assert.ok(notFound.json.error.includes("Location not found"));
  });

  console.log(`\nE2E Results: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
