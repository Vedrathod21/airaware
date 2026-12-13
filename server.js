const express = require("express");
const path = require("path");
const fs = require("fs");
const science = require("./js/data.js");
const openMeteo = require("./src/adapters/openMeteoAdapter.js");
const nasaGibs = require("./src/adapters/nasaGibsAdapter.js");
const firestoreSensors = require("./src/adapters/firestoreSensorAdapter.js");
const { createRateLimiter } = require("./src/middleware/rateLimiter.js");
const { apiTelemetryMiddleware, getTelemetrySnapshot } = require("./src/services/apiTelemetry.js");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set("trust proxy", 1);
app.use(express.json({ limit: "256kb" }));

// Open API CORS, Rate Limiting & Telemetry
app.use("/api", (req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});
app.use("/api", apiTelemetryMiddleware);
app.use("/api", createRateLimiter({ windowMs: 60000, maxRequests: 120 }));

// Serve static frontend assets safely (never expose server.js, rules, or package.json)
app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));

app.get("/firebase-applet-config.json", (req, res) => {
  const cfgPath = path.join(__dirname, "firebase-applet-config.json");
  if (!fs.existsSync(cfgPath)) {
    return res.status(404).json({ error: "Firebase config not found" });
  }
  res.sendFile(cfgPath);
});

// ---------- Open Environmental API v1 ----------

app.get("/api/v1/health", (req, res) => {
  res.json({
    service: "AIRAWARE Open Environmental API",
    version: "1.1.0",
    status: "operational",
    cache: openMeteo.getCacheStats(),
    timestamp: new Date().toISOString()
  });
});

app.get("/api/v1/metrics", (req, res) => {
  res.json({
    service: "AIRAWARE API Telemetry",
    telemetry: getTelemetrySnapshot(),
    cache: openMeteo.getCacheStats()
  });
});

app.get("/api/v1/airquality", async (req, res) => {
  try {
    const loc = await openMeteo.resolveLocation(req.query);
    const pastDays = Math.min(5, Math.max(1, Number(req.query.pastDays) || 2));
    const forecastDays = Math.min(5, Math.max(1, Number(req.query.forecastDays) || 3));

    const [aqData, weatherData] = await Promise.all([
      openMeteo.fetchAirQuality(loc.latitude, loc.longitude, { forecastDays, pastDays }),
      openMeteo.fetchWeather(loc.latitude, loc.longitude, { forecastDays, pastDays })
    ]);

    const currentAq = aqData.current || {};
    const currentWx = weatherData.current || {};
    const usAqi = currentAq.us_aqi ?? science.pm25ToAqi(currentAq.pm2_5);
    const category = science.getAqiCategory(usAqi ?? 0);
    const quality = science.computeDataQualityScore({
      calibrationStatus: "co_located",
      dataProvenance: "public_reference",
      pm25: currentAq.pm2_5,
      pm10: currentAq.pm10,
      humidity: currentWx.relative_humidity_2m
    });

    const hourlyAq = aqData.hourly || {};
    const hourlyWx = weatherData.hourly || {};
    const pm25Stats = science.computeSeriesStatistics(hourlyAq.pm2_5 || []);
    const pm10Stats = science.computeSeriesStatistics(hourlyAq.pm10 || []);

    const correlations = {
      pm25VsTemp: science.computePearsonCorrelation(hourlyAq.pm2_5, hourlyWx.temperature_2m),
      pm25VsHumidity: science.computePearsonCorrelation(hourlyAq.pm2_5, hourlyWx.relative_humidity_2m),
      pm25VsWind: science.computePearsonCorrelation(hourlyAq.pm2_5, hourlyWx.wind_speed_10m)
    };

    res.json({
      location: {
        name: loc.name,
        latitude: loc.latitude,
        longitude: loc.longitude,
        timezone: aqData.timezone || "UTC"
      },
      airQuality: {
        usAqi: usAqi != null ? Math.round(usAqi) : null,
        europeanAqi: currentAq.european_aqi ?? null,
        category: category.label,
        color: category.color,
        guidance: category.guidance,
        pm25: currentAq.pm2_5 ?? null,
        pm10: currentAq.pm10 ?? null,
        no2: currentAq.nitrogen_dioxide ?? null,
        o3: currentAq.ozone ?? null,
        so2: currentAq.sulphur_dioxide ?? null,
        co: currentAq.carbon_monoxide ?? null
      },
      weather: {
        temperatureC: currentWx.temperature_2m ?? null,
        apparentTempC: currentWx.apparent_temperature ?? null,
        humidityPct: currentWx.relative_humidity_2m ?? null,
        windSpeedKmh: currentWx.wind_speed_10m ?? null,
        windDirectionDeg: currentWx.wind_direction_10m ?? null,
        surfacePressureHpa: currentWx.surface_pressure ?? null,
        cloudCoverPct: currentWx.cloud_cover ?? null,
        precipitationMm: currentWx.precipitation ?? null,
        shortwaveRadiationWm2: currentWx.shortwave_radiation ?? null
      },
      satelliteColumns: {
        aerosolOpticalDepth550nm: currentAq.aerosol_optical_depth ?? null,
        mineralDustUgm3: currentAq.dust ?? null,
        uvIndex: currentAq.uv_index ?? null,
        columnClassification: nasaGibs.classifyAodColumn(currentAq.aerosol_optical_depth),
        scientificNote: "Columnar AOD measures atmospheric light extinction and is not equivalent to ground-level PM2.5."
      },
      statistics: {
        pm25: pm25Stats,
        pm10: pm10Stats,
        weatherCorrelations: correlations
      },
      hourly: hourlyAq,
      weatherHourly: hourlyWx,
      provenance: {
        dataProvenance: "public_model_estimate",
        regulatoryGrade: false,
        sources: ["Open-Meteo Air Quality (CAMS)", "Open-Meteo Weather Forecast"],
        qualityScore: quality.score,
        qualityTier: quality.tier,
        flags: quality.flags,
        timestamp: currentAq.time || new Date().toISOString()
      }
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Failed to fetch air quality" });
  }
});

app.get("/api/v1/weather", async (req, res) => {
  try {
    const loc = await openMeteo.resolveLocation(req.query);
    const weatherData = await openMeteo.fetchWeather(loc.latitude, loc.longitude);
    res.json({
      location: loc,
      current: weatherData.current || {},
      hourly: weatherData.hourly || {},
      provenance: {
        dataProvenance: "public_model_estimate",
        regulatoryGrade: false,
        source: "Open-Meteo Weather Forecast API"
      }
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Failed to fetch weather" });
  }
});

app.get("/api/v1/forecast", async (req, res) => {
  try {
    const loc = await openMeteo.resolveLocation(req.query);
    const hours = Math.min(120, Math.max(6, Number(req.query.hours) || 48));
    const aqData = await openMeteo.fetchAirQuality(loc.latitude, loc.longitude, { forecastDays: 3, pastDays: 2 });
    const hourly = aqData.hourly || {};
    const times = (hourly.time || []).slice(0, hours);
    const pm25 = (hourly.pm2_5 || []).slice(0, hours);
    const pm10 = (hourly.pm10 || []).slice(0, hours);
    const usAqi = (hourly.us_aqi || []).slice(0, hours);

    res.json({
      location: loc,
      hoursReturned: times.length,
      statistics: {
        pm25: science.computeSeriesStatistics(pm25),
        pm10: science.computeSeriesStatistics(pm10)
      },
      series: times.map((t, i) => ({
        time: t,
        pm25: pm25[i] ?? null,
        pm10: pm10[i] ?? null,
        usAqi: usAqi[i] ?? null
      })),
      provenance: {
        dataProvenance: "public_model_estimate",
        regulatoryGrade: false,
        source: "Open-Meteo Air Quality API"
      }
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Failed to fetch forecast" });
  }
});

app.get("/api/v1/predict", async (req, res) => {
  try {
    const loc = await openMeteo.resolveLocation(req.query);
    const horizon = Math.min(48, Math.max(6, Number(req.query.horizon) || 24));
    const aqData = await openMeteo.fetchAirQuality(loc.latitude, loc.longitude, { forecastDays: 2, pastDays: 2 });
    const hourly = aqData.hourly || {};
    const times = hourly.time || [];
    const nowMs = Date.now();

    let cutoff = times.findIndex((t) => new Date(t).getTime() > nowMs);
    if (cutoff === -1) cutoff = times.length;
    const pastTimes = times.slice(0, cutoff);
    const pastPm25 = (hourly.pm2_5 || []).slice(0, cutoff);
    const pastPm10 = (hourly.pm10 || []).slice(0, cutoff);

    const pm25Forecast = science.forecastPollutantSeries(pastPm25, horizon);
    const pm10Forecast = science.forecastPollutantSeries(pastPm10, horizon);
    const pm25Anomalies = science.detectPollutantAnomalies(pastPm25, pastTimes, 2.0);
    const pm10Anomalies = science.detectPollutantAnomalies(pastPm10, pastTimes, 2.0);

    const peakPredPm25 = pm25Forecast.predictions.reduce(
      (best, p) => (p.predicted > best.predicted ? p : best),
      { stepHours: 0, predicted: 0 }
    );

    res.json({
      location: loc,
      model: {
        name: "AIRAWARE Damped-Trend + Diurnal Harmonic Time-Series Forecaster",
        version: "1.1.0",
        anomalyDetector: "Rolling Z-Score Outlier Detector (|z| >= 2.0)",
        trainingWindowHours: pastPm25.length,
        horizonHours: horizon,
        predictionTimestamp: new Date().toISOString()
      },
      pm25: {
        ...pm25Forecast,
        peakPredicted: peakPredPm25,
        peakPredictedAqi: science.pm25ToAqi(peakPredPm25.predicted),
        anomalies: pm25Anomalies
      },
      pm10: {
        ...pm10Forecast,
        anomalies: pm10Anomalies
      },
      provenance: {
        dataProvenance: "ai_statistical_forecast",
        regulatoryGrade: false,
        note: "Statistical time-series model derived from Open-Meteo past hourly series. Use official advisories for health decisions."
      }
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Failed to generate prediction" });
  }
});

app.get("/api/v1/satellite", async (req, res) => {
  try {
    const loc = await openMeteo.resolveLocation(req.query);
    const aqData = await openMeteo.fetchAirQuality(loc.latitude, loc.longitude, { forecastDays: 1, pastDays: 1 });
    const c = aqData.current || {};
    const gibsLayers = nasaGibs.getGibsLayers();

    res.json({
      location: loc,
      observations: {
        aerosolOpticalDepth550nm: c.aerosol_optical_depth ?? null,
        dustConcentrationUgm3: c.dust ?? null,
        uvIndex: c.uv_index ?? null,
        groundPm25Ugm3: c.pm2_5 ?? null,
        columnAerosolClassification: nasaGibs.classifyAodColumn(c.aerosol_optical_depth)
      },
      gibsLayers,
      provenance: {
        dataProvenance: "satellite_estimated",
        regulatoryGrade: false,
        sources: ["CAMS / Open-Meteo Aerosol Column", "NASA GIBS EOSDIS WMTS"],
        scientificNotice:
          "Satellite AOD measures total atmospheric column light extinction and must never be treated as a direct ground-level PM2.5 measurement."
      }
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Failed to fetch satellite data" });
  }
});

app.get("/api/v1/compare", async (req, res) => {
  try {
    const cityA = typeof req.query.cityA === "string" && req.query.cityA.trim() ? req.query.cityA.trim() : "Delhi";
    const cityB = typeof req.query.cityB === "string" && req.query.cityB.trim() ? req.query.cityB.trim() : "London";

    const [locA, locB] = await Promise.all([
      openMeteo.resolveLocation({ city: cityA }),
      openMeteo.resolveLocation({ city: cityB })
    ]);

    const [aqA, wxA, aqB, wxB] = await Promise.all([
      openMeteo.fetchAirQuality(locA.latitude, locA.longitude, { forecastDays: 1, pastDays: 1 }),
      openMeteo.fetchWeather(locA.latitude, locA.longitude, { forecastDays: 1, pastDays: 1 }),
      openMeteo.fetchAirQuality(locB.latitude, locB.longitude, { forecastDays: 1, pastDays: 1 }),
      openMeteo.fetchWeather(locB.latitude, locB.longitude, { forecastDays: 1, pastDays: 1 })
    ]);

    const summarize = (loc, aq, wx) => {
      const c = aq.current || {};
      const w = wx.current || {};
      const aqi = c.us_aqi ?? science.pm25ToAqi(c.pm2_5);
      return {
        location: loc,
        usAqi: aqi != null ? Math.round(aqi) : null,
        category: science.getAqiCategory(aqi ?? 0).label,
        pm25: c.pm2_5 ?? null,
        pm10: c.pm10 ?? null,
        no2: c.nitrogen_dioxide ?? null,
        o3: c.ozone ?? null,
        aod550nm: c.aerosol_optical_depth ?? null,
        temperatureC: w.temperature_2m ?? null,
        humidityPct: w.relative_humidity_2m ?? null,
        windSpeedKmh: w.wind_speed_10m ?? null,
        stats24hPm25: science.computeSeriesStatistics((aq.hourly?.pm2_5 || []).slice(-24))
      };
    };

    const summaryA = summarize(locA, aqA, wxA);
    const summaryB = summarize(locB, aqB, wxB);

    res.json({
      comparison: [summaryA, summaryB],
      delta: {
        pm25Diff:
          summaryA.pm25 != null && summaryB.pm25 != null
            ? Number((summaryA.pm25 - summaryB.pm25).toFixed(1))
            : null,
        aqiDiff:
          summaryA.usAqi != null && summaryB.usAqi != null ? summaryA.usAqi - summaryB.usAqi : null
      },
      provenance: {
        dataProvenance: "public_model_estimate",
        regulatoryGrade: false,
        source: "Open-Meteo Air Quality & Weather Forecast"
      }
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Comparison failed" });
  }
});

app.get("/api/v1/locations", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const provenanceFilter = typeof req.query.provenance === "string" ? req.query.provenance.trim() : "";

  let bbox = null;
  if (typeof req.query.bbox === "string" && req.query.bbox.trim()) {
    const parts = req.query.bbox.split(",").map(Number);
    if (parts.length === 4 && parts.every((n) => !isNaN(n))) {
      bbox = { minLat: parts[0], minLon: parts[1], maxLat: parts[2], maxLon: parts[3] };
    }
  }

  const communitySensors = await firestoreSensors.fetchPublicSensors(100);
  let combined = [
    ...communitySensors,
    ...science.SAMPLE_LOCATIONS.map((l) => ({
      ...l,
      regulatoryGrade: false
    }))
  ];

  if (provenanceFilter) {
    combined = combined.filter((item) => item.dataProvenance === provenanceFilter);
  }
  if (bbox) {
    combined = combined.filter(
      (item) =>
        item.lat >= bbox.minLat &&
        item.lat <= bbox.maxLat &&
        item.lon >= bbox.minLon &&
        item.lon <= bbox.maxLon
    );
  }

  const total = combined.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  const paged = combined.slice(offset, offset + limit);

  res.json({
    page,
    limit,
    total,
    totalPages,
    count: paged.length,
    communityCount: communitySensors.length,
    demoCount: science.SAMPLE_LOCATIONS.length,
    locations: paged,
    provenancePolicy:
      "Each record explicitly marks dataProvenance ('community_measured' vs 'simulated' vs 'public_reference') and regulatoryGrade: false."
  });
});

app.get("/api/v1/openapi.json", (req, res) => {
  res.json({
    openapi: "3.0.3",
    info: {
      title: "AIRAWARE Open Environmental Intelligence API",
      version: "1.1.0",
      description:
        "Versioned, rate-limited open environmental REST API for live air quality, weather telemetry, statistical forecasting, satellite column data, regional comparisons, and community sensors."
    },
    paths: {
      "/api/v1/health": { get: { summary: "Service health & cache telemetry" } },
      "/api/v1/metrics": { get: { summary: "API usage and latency telemetry" } },
      "/api/v1/airquality": {
        get: {
          summary: "Current air quality, weather, weather correlations, satellite column & statistics",
          parameters: [
            { name: "city", in: "query", schema: { type: "string" } },
            { name: "lat", in: "query", schema: { type: "number" } },
            { name: "lon", in: "query", schema: { type: "number" } },
            { name: "pastDays", in: "query", schema: { type: "integer", default: 2 } },
            { name: "forecastDays", in: "query", schema: { type: "integer", default: 3 } }
          ]
        }
      },
      "/api/v1/weather": { get: { summary: "Current & hourly weather telemetry" } },
      "/api/v1/forecast": { get: { summary: "Hourly PM2.5 / PM10 / AQI series with summary stats" } },
      "/api/v1/predict": { get: { summary: "AI statistical time-series prediction & z-score anomaly detection" } },
      "/api/v1/satellite": { get: { summary: "Satellite AOD 550nm, dust, UV, and NASA GIBS WMTS metadata" } },
      "/api/v1/compare": {
        get: {
          summary: "Compare two cities side-by-side across pollutants, weather, and satellite AOD",
          parameters: [
            { name: "cityA", in: "query", schema: { type: "string", default: "Delhi" } },
            { name: "cityB", in: "query", schema: { type: "string", default: "London" } }
          ]
        }
      },
      "/api/v1/locations": {
        get: {
          summary: "Paginated, filterable community sensors and simulated demo locations",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 50 } },
            { name: "provenance", in: "query", schema: { type: "string" } },
            { name: "bbox", in: "query", schema: { type: "string", description: "minLat,minLon,maxLat,maxLon" } }
          ]
        }
      }
    }
  });
});

// ---------- Page Routes ----------
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`AIRAWARE server listening on http://0.0.0.0:${PORT}`);
});
