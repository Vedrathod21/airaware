/**
 * AIRAWARE Unit Tests — AQI helpers
 * Run: node tests/test_aqi.js
 */

const assert = require("assert");

// Minimal re-implementation of helpers for Node (no DOM)
const BREAKPOINTS = [
  { max: 50, label: "Good", color: "#4ade80" },
  { max: 100, label: "Moderate", color: "#facc15" },
  { max: 150, label: "Unhealthy for Sensitive Groups", color: "#fb923c" },
  { max: 200, label: "Unhealthy", color: "#f87171" },
  { max: 300, label: "Very Unhealthy", color: "#c084fc" },
  { max: 500, label: "Hazardous", color: "#e11d48" }
];

function getAqiCategory(aqi) {
  for (const b of BREAKPOINTS) {
    if (aqi <= b.max) return b;
  }
  return BREAKPOINTS[BREAKPOINTS.length - 1];
}

function pm25ToAqi(pm25) {
  if (pm25 == null || isNaN(pm25)) return null;
  const c = Number(pm25);
  if (c <= 12.0) return Math.round((50 / 12) * c);
  if (c <= 35.4) return Math.round(50 + ((100 - 50) / (35.4 - 12.1)) * (c - 12.1));
  if (c <= 55.4) return Math.round(100 + ((150 - 100) / (55.4 - 35.5)) * (c - 35.5));
  if (c <= 150.4) return Math.round(150 + ((200 - 150) / (150.4 - 55.5)) * (c - 55.5));
  if (c <= 250.4) return Math.round(200 + ((300 - 200) / (250.4 - 150.5)) * (c - 150.5));
  return Math.round(300 + ((500 - 300) / (500.4 - 250.5)) * Math.min(c, 500.4) - 250.5);
}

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

console.log("\nAIRAWARE AQI Helper Tests\n");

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

console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
