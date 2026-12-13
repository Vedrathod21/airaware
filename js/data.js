/**
 * AIRAWARE — Environmental Science, AQI, Quality & Forecasting Engine
 * Works both in browser (window.AIRAWARE_*) and Node.js (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.AIRAWARE_SAMPLE_LOCATIONS = api.SAMPLE_LOCATIONS;
    window.AIRAWARE_AQI_BREAKPOINTS = api.AQI_BREAKPOINTS;
    window.AIRAWARE_SCIENCE = api;
    window.getAqiCategory = api.getAqiCategory;
    window.pm25ToAqi = api.pm25ToAqi;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const nowIso = () => new Date().toISOString();

  const SAMPLE_LOCATIONS = [
    {
      id: "cd-delhi-01",
      name: "Delhi Central (Demo)",
      lat: 28.6139,
      lon: 77.209,
      type: "community",
      hardwareModel: "ESP32 + PMS5003 + BME280",
      calibrationStatus: "co_located",
      dataProvenance: "simulated",
      qualityScore: 76,
      pm25: 92,
      pm10: 148,
      aqi: 170,
      tempC: 26.4,
      humidity: 54,
      source: "Simulated Demo Node",
      updated: nowIso()
    },
    {
      id: "cd-mumbai-01",
      name: "Mumbai Bandra (Demo)",
      lat: 19.0596,
      lon: 72.8295,
      type: "community",
      hardwareModel: "ESP32 + SDS011 + DHT22",
      calibrationStatus: "uncalibrated",
      dataProvenance: "simulated",
      qualityScore: 64,
      pm25: 58,
      pm10: 95,
      aqi: 152,
      tempC: 29.8,
      humidity: 72,
      source: "Simulated Demo Node",
      updated: nowIso()
    },
    {
      id: "cd-bangalore-01",
      name: "Bengaluru Koramangala (Demo)",
      lat: 12.9352,
      lon: 77.6245,
      type: "community",
      hardwareModel: "ESP32 + SPS30 + SHT45",
      calibrationStatus: "factory_calibrated",
      dataProvenance: "simulated",
      qualityScore: 84,
      pm25: 41,
      pm10: 72,
      aqi: 115,
      tempC: 24.5,
      humidity: 61,
      source: "Simulated Demo Node",
      updated: nowIso()
    },
    {
      id: "cd-london-01",
      name: "London Westminster (Demo)",
      lat: 51.4975,
      lon: -0.1357,
      type: "public",
      hardwareModel: "Virtual / Reference Proxy",
      calibrationStatus: "co_located",
      dataProvenance: "simulated",
      qualityScore: 88,
      pm25: 18,
      pm10: 28,
      aqi: 63,
      tempC: 11.2,
      humidity: 76,
      source: "Simulated Reference Proxy",
      updated: nowIso()
    },
    {
      id: "cd-nyc-01",
      name: "New York Midtown (Demo)",
      lat: 40.7549,
      lon: -73.984,
      type: "public",
      hardwareModel: "Virtual / Reference Proxy",
      calibrationStatus: "co_located",
      dataProvenance: "simulated",
      qualityScore: 89,
      pm25: 22,
      pm10: 35,
      aqi: 72,
      tempC: 9.8,
      humidity: 58,
      source: "Simulated Reference Proxy",
      updated: nowIso()
    },
    {
      id: "cd-tokyo-01",
      name: "Tokyo Shibuya (Demo)",
      lat: 35.6595,
      lon: 139.7004,
      type: "public",
      hardwareModel: "Virtual / Reference Proxy",
      calibrationStatus: "factory_calibrated",
      dataProvenance: "simulated",
      qualityScore: 91,
      pm25: 15,
      pm10: 24,
      aqi: 57,
      tempC: 14.1,
      humidity: 52,
      source: "Simulated Reference Proxy",
      updated: nowIso()
    },
    {
      id: "cd-sao-01",
      name: "São Paulo Paulista (Demo)",
      lat: -23.5614,
      lon: -46.6558,
      type: "community",
      hardwareModel: "ESP32 + PMS5003 + BME280",
      calibrationStatus: "co_located",
      dataProvenance: "simulated",
      qualityScore: 78,
      pm25: 35,
      pm10: 58,
      aqi: 99,
      tempC: 23.4,
      humidity: 66,
      source: "Simulated Demo Node",
      updated: nowIso()
    },
    {
      id: "cd-lagos-01",
      name: "Lagos Island (Demo)",
      lat: 6.4541,
      lon: 3.3947,
      type: "community",
      hardwareModel: "LoRaWAN Environmental Node",
      calibrationStatus: "uncalibrated",
      dataProvenance: "simulated",
      qualityScore: 62,
      pm25: 78,
      pm10: 120,
      aqi: 163,
      tempC: 30.2,
      humidity: 79,
      source: "Simulated Demo Node",
      updated: nowIso()
    }
  ];

  const AQI_BREAKPOINTS = [
    { max: 50, label: "Good", color: "#4ade80", guidance: "Air quality is satisfactory; minimal pollution risk." },
    { max: 100, label: "Moderate", color: "#facc15", guidance: "Acceptable air quality; unusually sensitive individuals should monitor symptoms." },
    { max: 150, label: "Unhealthy for Sensitive Groups", color: "#fb923c", guidance: "Sensitive groups (children, elderly, respiratory conditions) should reduce prolonged outdoor exertion." },
    { max: 200, label: "Unhealthy", color: "#f87171", guidance: "Everyone may begin to experience health effects; limit strenuous outdoor activity." },
    { max: 300, label: "Very Unhealthy", color: "#c084fc", guidance: "Health alert: avoid prolonged outdoor exposure and keep indoor air filtered." },
    { max: 500, label: "Hazardous", color: "#e11d48", guidance: "Emergency conditions: remain indoors with air filtration and consult official advisories." }
  ];

  function getAqiCategory(aqi) {
    const val = Number(aqi);
    if (isNaN(val)) return AQI_BREAKPOINTS[0];
    for (const b of AQI_BREAKPOINTS) {
      if (val <= b.max) return b;
    }
    return AQI_BREAKPOINTS[AQI_BREAKPOINTS.length - 1];
  }

  /** Approximate US EPA AQI from PM2.5 (µg/m³) — piecewise linear segments */
  function pm25ToAqi(pm25) {
    if (pm25 == null || pm25 === "" || isNaN(pm25)) return null;
    const c = Math.max(0, Number(pm25));
    if (c <= 12.0) return Math.round((50 / 12) * c);
    if (c <= 35.4) return Math.round(50 + ((100 - 50) / (35.4 - 12.1)) * (c - 12.1));
    if (c <= 55.4) return Math.round(100 + ((150 - 100) / (55.4 - 35.5)) * (c - 35.5));
    if (c <= 150.4) return Math.round(150 + ((200 - 150) / (150.4 - 55.5)) * (c - 55.5));
    if (c <= 250.4) return Math.round(200 + ((300 - 200) / (250.4 - 150.5)) * (c - 150.5));
    const capped = Math.min(c, 500.4);
    return Math.round(300 + ((500 - 300) / (500.4 - 250.5)) * (capped - 250.5));
  }

  /**
   * Compute Data Quality & Confidence Score (0-100)
   * Evaluates calibration status, sensor provenance, humidity drift risk, and physical plausibility (PM10 >= PM2.5).
   */
  function computeDataQualityScore({
    calibrationStatus = "uncalibrated",
    dataProvenance = "community_measured",
    pm25 = null,
    pm10 = null,
    humidity = null
  }) {
    let score = 55;
    if (calibrationStatus === "factory_calibrated") score += 20;
    else if (calibrationStatus === "co_located") score += 28;
    else score += 5;

    if (dataProvenance === "public_reference") score += 12;
    else if (dataProvenance === "community_measured") score += 6;
    else if (dataProvenance === "satellite_estimated") score += 4;
    else if (dataProvenance === "simulated") score -= 5;

    const flags = [];
    if (humidity != null && Number(humidity) > 80) {
      score -= 8;
      flags.push("High RH (>80%) hygroscopic aerosol bias risk");
    }
    if (pm25 != null && pm10 != null && Number(pm10) < Number(pm25) * 0.9) {
      score -= 12;
      flags.push("PM10 < PM2.5 physical ratio anomaly");
    }
    if (pm25 == null || pm10 == null) {
      score -= 10;
      flags.push("Incomplete particulate channels");
    }

    const bounded = Math.max(10, Math.min(100, Math.round(score)));
    const tier = bounded >= 80 ? "High Confidence" : bounded >= 60 ? "Moderate Confidence" : "Indicative / Uncalibrated";
    return { score: bounded, tier, flags };
  }

  /**
   * Statistical Time-Series Forecasting (Damped Linear Trend + Diurnal Cycle + Uncertainty Band)
   * Operates strictly on observed/modeled numeric arrays; zero fabricated outputs.
   */
  function forecastPollutantSeries(values, horizon = 24) {
    const clean = (values || [])
      .map((v, idx) => ({ idx, v: v == null || isNaN(v) ? null : Number(v) }))
      .filter((p) => p.v !== null);

    if (clean.length < 6) {
      return {
        horizon: 0,
        predictions: [],
        trendDirection: "insufficient_data",
        slopePerHour: 0,
        rmse: null,
        confidence: 0
      };
    }

    // Use trailing 36 points for local trend estimation
    const windowPts = clean.slice(-36);
    const n = windowPts.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += windowPts[i].v;
      sumXY += i * windowPts[i].v;
      sumXX += i * i;
    }

    const denom = n * sumXX - sumX * sumX;
    const rawSlope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const meanY = sumY / n;
    const intercept = meanY - rawSlope * ((n - 1) / 2);

    // Compute residuals & RMSE
    let sqErr = 0;
    for (let i = 0; i < n; i++) {
      const fitted = intercept + rawSlope * i;
      const err = windowPts[i].v - fitted;
      sqErr += err * err;
    }
    const rmse = Math.sqrt(sqErr / n);

    // Estimate 24h diurnal amplitude from window if >= 24 pts
    const diurnalOffsets = new Array(24).fill(0);
    if (n >= 24) {
      const counts = new Array(24).fill(0);
      for (let i = 0; i < n; i++) {
        const phase = i % 24;
        const detrended = windowPts[i].v - (intercept + rawSlope * i);
        diurnalOffsets[phase] += detrended;
        counts[phase] += 1;
      }
      for (let h = 0; h < 24; h++) {
        diurnalOffsets[h] = counts[h] > 0 ? diurnalOffsets[h] / counts[h] : 0;
      }
    }

    const lastValue = windowPts[n - 1].v;
    const predictions = [];
    const damping = 0.92;
    let cumulativeSlope = 0;

    for (let step = 1; step <= horizon; step++) {
      cumulativeSlope += rawSlope * Math.pow(damping, step);
      const diurnal = diurnalOffsets[(n - 1 + step) % 24] * 0.5;
      const predicted = Math.max(0, lastValue + cumulativeSlope + diurnal);
      const band = Math.max(2.5, 1.645 * rmse * Math.sqrt(1 + step / 12));
      predictions.push({
        stepHours: step,
        predicted: Number(predicted.toFixed(1)),
        lower: Number(Math.max(0, predicted - band).toFixed(1)),
        upper: Number((predicted + band).toFixed(1))
      });
    }

    const trendDirection =
      rawSlope > 0.35 ? "rising" : rawSlope < -0.35 ? "falling" : "stable";
    const relError = meanY > 0 ? Math.min(1, rmse / meanY) : 0.5;
    const confidence = Number(Math.max(0.25, Math.min(0.95, 1 - relError * 0.7)).toFixed(2));

    return {
      horizon,
      predictions,
      trendDirection,
      slopePerHour: Number(rawSlope.toFixed(2)),
      rmse: Number(rmse.toFixed(2)),
      confidence
    };
  }

  /**
   * Robust Z-Score Anomaly Detection (using mean/std with minimum variance floor)
   */
  function detectPollutantAnomalies(values, timestamps = [], threshold = 2.0) {
    const valid = (values || [])
      .map((v, i) => ({ index: i, value: v == null || isNaN(v) ? null : Number(v), time: timestamps[i] || null }))
      .filter((x) => x.value !== null);

    if (valid.length < 8) return [];

    const mean = valid.reduce((s, x) => s + x.value, 0) / valid.length;
    const variance = valid.reduce((s, x) => s + Math.pow(x.value - mean, 2), 0) / valid.length;
    const std = Math.max(3.0, Math.sqrt(variance));

    const anomalies = [];
    for (const item of valid) {
      const z = (item.value - mean) / std;
      if (Math.abs(z) >= threshold) {
        anomalies.push({
          index: item.index,
          time: item.time,
          value: Number(item.value.toFixed(1)),
          zScore: Number(z.toFixed(2)),
          severity: Math.abs(z) >= 3.0 ? "high" : "elevated",
          direction: z > 0 ? "spike" : "drop"
        });
      }
    }
    return anomalies;
  }

  /**
   * Statistical Summary for pollutant or meteorological series (tracks missing values explicitly)
   */
  function computeSeriesStatistics(values) {
    const arr = Array.isArray(values) ? values : [];
    const valid = arr.filter((v) => v != null && v !== "" && !isNaN(v)).map(Number);
    const missingCount = arr.length - valid.length;
    if (valid.length === 0) {
      return { count: 0, missingCount, min: null, max: null, mean: null, median: null, stdDev: null };
    }
    const sorted = [...valid].sort((a, b) => a - b);
    const sum = valid.reduce((s, v) => s + v, 0);
    const mean = sum / valid.length;
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    const variance = valid.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / valid.length;
    return {
      count: valid.length,
      missingCount,
      min: Number(sorted[0].toFixed(1)),
      max: Number(sorted[sorted.length - 1].toFixed(1)),
      mean: Number(mean.toFixed(1)),
      median: Number(median.toFixed(1)),
      stdDev: Number(Math.sqrt(variance).toFixed(2))
    };
  }

  /**
   * Pearson correlation coefficient r between two numeric series (e.g., PM2.5 vs Wind Speed)
   */
  function computePearsonCorrelation(xs, ys) {
    const pairs = [];
    const len = Math.min((xs || []).length, (ys || []).length);
    for (let i = 0; i < len; i++) {
      const x = xs[i];
      const y = ys[i];
      if (x != null && y != null && !isNaN(x) && !isNaN(y)) {
        pairs.push([Number(x), Number(y)]);
      }
    }
    if (pairs.length < 6) {
      return { n: pairs.length, r: null, strength: "insufficient_data" };
    }
    const n = pairs.length;
    const meanX = pairs.reduce((s, p) => s + p[0], 0) / n;
    const meanY = pairs.reduce((s, p) => s + p[1], 0) / n;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (const [x, y] of pairs) {
      const dx = x - meanX;
      const dy = y - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const denom = Math.sqrt(denX * denY);
    if (denom === 0) return { n, r: 0, strength: "none" };
    const r = Number((num / denom).toFixed(3));
    const absR = Math.abs(r);
    const strength = absR >= 0.6 ? "strong" : absR >= 0.3 ? "moderate" : "weak";
    return { n, r, strength };
  }

  return {
    SAMPLE_LOCATIONS,
    AQI_BREAKPOINTS,
    getAqiCategory,
    pm25ToAqi,
    computeDataQualityScore,
    forecastPollutantSeries,
    detectPollutantAnomalies,
    computeSeriesStatistics,
    computePearsonCorrelation
  };
});
