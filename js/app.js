/**
 * AIRAWARE Core Application
 * Cloud Dynasty Environmental Intelligence Platform
 */

(function () {
  "use strict";

  let map = null;
  let chart = null;
  let markersLayer = null;
  let plumeLayer = null;
  let satelliteLayer = null;

  let currentUser = null;
  let allNodes = [];
  let myNodes = [];
  let activeNodeFilter = "all";
  let activeSatLayer = "none";
  let showPlume = false;
  let lastAnalyzedLocation = { name: "Delhi", latitude: 28.6139, longitude: 77.209 };
  let lastAqPayload = null;
  let lastPredPayload = null;
  let lastSatelliteMeta = null;
  let chartRangeHours = 96;
  let wxOverlay = "none";
  let selectedApiEndpoint = "/api/v1/airquality?city=Delhi";

  function $(sel) {
    return document.querySelector(sel);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTime(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch {
      return String(iso);
    }
  }

  function showAlert(elSelector, message, type = "info") {
    const el = $(elSelector);
    if (!el) return;
    el.textContent = message;
    el.className = `inline-alert ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
    el.classList.remove("hidden");
  }

  function hideAlert(elSelector) {
    const el = $(elSelector);
    if (el) el.classList.add("hidden");
  }

  // ---------- Map & Satellite ----------
  function initMap() {
    map = L.map("map-container", {
      zoomControl: true,
      attributionControl: true
    }).setView([20, 10], 2);

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 19
    }).addTo(map);

    plumeLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);
  }

  function renderMapNodes() {
    if (!map || !markersLayer || !plumeLayer) return;
    markersLayer.clearLayers();
    plumeLayer.clearLayers();

    const filtered = allNodes.filter((n) => {
      if (activeNodeFilter === "community") return n.dataProvenance === "community_measured";
      if (activeNodeFilter === "simulated") return n.dataProvenance === "simulated";
      return true;
    });

    filtered.forEach((loc) => {
      const aqi = loc.aqi ?? (loc.pm25 != null ? window.pm25ToAqi(loc.pm25) : 50);
      const cat = window.getAqiCategory(aqi);
      const isCommunity = loc.dataProvenance === "community_measured";

      if (showPlume) {
        L.circle([loc.lat, loc.lon], {
          radius: Math.max(25000, (aqi || 50) * 900),
          color: cat.color,
          fillColor: cat.color,
          fillOpacity: 0.14,
          weight: 1,
          opacity: 0.35
        }).addTo(plumeLayer);
      }

      const marker = L.circleMarker([loc.lat, loc.lon], {
        radius: isCommunity ? 10 : 8,
        fillColor: cat.color,
        color: isCommunity ? "#C8A96B" : "#030509",
        weight: isCommunity ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.92
      });

      const provenanceLabel =
        loc.dataProvenance === "community_measured" ? "Community Measured" : "Simulated Demo";

      marker.bindPopup(`
        <strong>${escapeHtml(loc.name)}</strong><br/>
        Provenance: ${escapeHtml(provenanceLabel)}<br/>
        Hardware: ${escapeHtml(loc.hardwareModel || loc.type)}<br/>
        Calibration: ${escapeHtml(loc.calibrationStatus || "uncalibrated")} · Quality: ${loc.qualityScore ?? "—"}/100<br/>
        PM2.5: ${loc.pm25 != null ? loc.pm25 + " µg/m³" : "Awaiting reading"}<br/>
        PM10: ${loc.pm10 != null ? loc.pm10 + " µg/m³" : "Awaiting reading"}<br/>
        AQI: ${aqi != null ? aqi + " (" + cat.label + ")" : "—"}<br/>
        <small>${escapeHtml(loc.source || "")} · ${formatTime(loc.updated)}</small>
      `);

      markersLayer.addLayer(marker);
    });

    updateHeroStats();
  }

  function updateHeroStats() {
    const withPm = allNodes.filter((n) => n.pm25 != null);
    $("#stat-locations").textContent = allNodes.length;
    if (withPm.length > 0) {
      const avgPm = Math.round(withPm.reduce((s, l) => s + Number(l.pm25), 0) / withPm.length);
      const avgAqi = Math.round(
        withPm.reduce((s, l) => s + Number(l.aqi ?? window.pm25ToAqi(l.pm25) ?? 0), 0) / withPm.length
      );
      $("#stat-pm25").textContent = avgPm;
      $("#stat-aqi").textContent = avgAqi;
    }
    const communityCount = allNodes.filter((n) => n.dataProvenance === "community_measured").length;
    $("#stat-updated").textContent = communityCount > 0 ? `${communityCount} live` : "Live API";
  }

  function applySatelliteOverlay(layerId) {
    activeSatLayer = layerId;
    if (!map) return;
    if (satelliteLayer) {
      map.removeLayer(satelliteLayer);
      satelliteLayer = null;
    }
    if (layerId === "none") return;

    const layers = lastSatelliteMeta?.gibsLayers || [];
    const match = layers.find((l) => l.id === layerId);
    const yesterday = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
    const fallbackUrl =
      layerId === "modis_aod"
        ? `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_Aerosol/default/${yesterday}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png`
        : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${yesterday}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;

    satelliteLayer = L.tileLayer(match?.tileUrl || fallbackUrl, {
      attribution: match?.attribution || "NASA GIBS / EOSDIS",
      opacity: layerId === "modis_aod" ? 0.65 : 0.55,
      maxNativeZoom: match?.maxZoom || 6,
      maxZoom: 18
    }).addTo(map);
  }

  // ---------- Location Intelligence, Weather, Predict & Satellite ----------
  async function analyzeLocation(queryText) {
    const q = String(queryText || "").trim();
    if (!q) return;

    const btn = $("#search-btn");
    btn.disabled = true;
    btn.textContent = "Analyzing…";
    hideAlert("#search-alert");

    try {
      const coordMatch = q.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
      const aqUrl = coordMatch
        ? `/api/v1/airquality?lat=${encodeURIComponent(coordMatch[1])}&lon=${encodeURIComponent(coordMatch[2])}`
        : `/api/v1/airquality?city=${encodeURIComponent(q)}`;

      const aqRes = await fetch(aqUrl);
      const aqPayload = await aqRes.json();
      if (!aqRes.ok) {
        const msg = aqPayload.error || "Unable to fetch location air quality";
        showAlert(
          "#search-alert",
          `${msg}. Try adding a city or country name (e.g. "Neighborhood, City") or enter lat,lon coordinates.`,
          "error"
        );
        return;
      }

      const { latitude, longitude, name } = aqPayload.location;
      lastAnalyzedLocation = { name, latitude, longitude };

      const [predRes, satRes] = await Promise.all([
        fetch(`/api/v1/predict?lat=${latitude}&lon=${longitude}&horizon=24`),
        fetch(`/api/v1/satellite?lat=${latitude}&lon=${longitude}`)
      ]);

      const predPayload = predRes.ok ? await predRes.json() : null;
      const satPayload = satRes.ok ? await satRes.json() : null;
      lastAqPayload = aqPayload;
      lastPredPayload = predPayload;
      lastSatelliteMeta = satPayload;

      renderCurrentPanel(aqPayload);
      renderSatelliteStrip(satPayload);
      renderAnalyticsAndPredictions(aqPayload, predPayload);

      if (map) {
        map.flyTo([latitude, longitude], 8, { duration: 1.0 });
      }
      if (activeSatLayer !== "none") {
        applySatelliteOverlay(activeSatLayer);
      }
    } catch (err) {
      console.warn("Location analysis network/parse notice:", err?.message || err);
      showAlert("#search-alert", `Could not analyze location: ${err.message || "Unknown error"}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Analyze";
    }
  }

  function renderCurrentPanel(payload) {
    const panel = $("#current-panel");
    panel.classList.remove("hidden");

    const { location, airQuality, weather, provenance } = payload;
    $("#location-resolved-name").textContent = location.name;
    $("#location-coords-meta").textContent = `${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)}`;
    $("#provenance-meta").textContent = `Public Model Estimate · Quality ${provenance.qualityScore}/100 (${provenance.qualityTier}) · Non-Regulatory`;

    const aqiEl = $("#aqi-value");
    aqiEl.textContent = airQuality.usAqi != null ? Math.round(airQuality.usAqi) : "—";
    aqiEl.style.color = airQuality.color || "var(--cd-ivory)";
    $("#aqi-category").textContent = airQuality.category || "—";
    $("#aqi-category").style.color = airQuality.color || "var(--cd-ivory)";
    $("#aqi-guidance").textContent = airQuality.guidance || "";

    const pollutants = [
      { name: "PM2.5", value: airQuality.pm25, unit: "µg/m³" },
      { name: "PM10", value: airQuality.pm10, unit: "µg/m³" },
      { name: "NO₂", value: airQuality.no2, unit: "µg/m³" },
      { name: "O₃", value: airQuality.o3, unit: "µg/m³" },
      { name: "SO₂", value: airQuality.so2, unit: "µg/m³" },
      { name: "CO", value: airQuality.co, unit: "µg/m³" }
    ];

    $("#pollutant-cards").innerHTML = pollutants
      .map(
        (p) => `
      <div class="pollutant-card">
        <div class="name">${p.name}</div>
        <div class="value">${p.value != null ? Number(p.value).toFixed(1) : "—"}</div>
        <div class="unit">${p.unit}</div>
      </div>`
      )
      .join("");

    const weatherItems = [
      { label: "Temperature", val: weather.temperatureC != null ? `${Number(weather.temperatureC).toFixed(1)} °C` : "—" },
      { label: "Humidity", val: weather.humidityPct != null ? `${Math.round(weather.humidityPct)} %` : "—" },
      { label: "Wind Speed", val: weather.windSpeedKmh != null ? `${Number(weather.windSpeedKmh).toFixed(1)} km/h` : "—" },
      { label: "Pressure", val: weather.surfacePressureHpa != null ? `${Math.round(weather.surfacePressureHpa)} hPa` : "—" },
      { label: "Cloud Cover", val: weather.cloudCoverPct != null ? `${Math.round(weather.cloudCoverPct)} %` : "—" },
      { label: "Solar Radiation", val: weather.shortwaveRadiationWm2 != null ? `${Math.round(weather.shortwaveRadiationWm2)} W/m²` : "—" }
    ];

    $("#weather-cards").innerHTML = weatherItems
      .map(
        (w) => `
      <div class="weather-item">
        <span class="w-label">${w.label}</span>
        <span class="w-val">${w.val}</span>
      </div>`
      )
      .join("");

    const flagText = provenance.flags?.length ? ` · Flags: ${provenance.flags.join(", ")}` : "";
    $("#quality-summary").textContent = `Quality Score: ${provenance.qualityScore}/100${flagText}`;
  }

  function renderSatelliteStrip(satPayload) {
    if (!satPayload || !satPayload.observations) return;
    const obs = satPayload.observations;
    $("#sat-aod").textContent = `AOD 550nm: ${obs.aerosolOpticalDepth550nm != null ? Number(obs.aerosolOpticalDepth550nm).toFixed(2) : "—"}`;
    $("#sat-dust").textContent = `Dust: ${obs.dustConcentrationUgm3 != null ? Number(obs.dustConcentrationUgm3).toFixed(1) + " µg/m³" : "—"}`;
    $("#sat-uv").textContent = `UV Index: ${obs.uvIndex != null ? Number(obs.uvIndex).toFixed(1) : "—"}`;
    $("#sat-class").textContent = obs.columnAerosolClassification || "—";
  }

  function renderAnalyticsAndPredictions(aqPayload, predPayload) {
    if (!aqPayload) return;
    const hourly = aqPayload.hourly || {};
    const wxHourly = aqPayload.weatherHourly || {};
    const allTimes = hourly.time || [];
    const totalLen = allTimes.length;
    const sliceStart = Math.max(0, totalLen - chartRangeHours);

    const times = allTimes.slice(sliceStart);
    const pm25 = (hourly.pm2_5 || []).slice(sliceStart);
    const pm10 = (hourly.pm10 || []).slice(sliceStart);
    const windArr = (wxHourly.wind_speed_10m || []).slice(sliceStart);
    const humArr = (wxHourly.relative_humidity_2m || []).slice(sliceStart);

    const baseLabels = times.map((t) =>
      new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit" })
    );

    const aiSeries = new Array(times.length).fill(null);
    const aiUpper = new Array(times.length).fill(null);

    if (predPayload && predPayload.pm25 && predPayload.pm25.predictions?.length) {
      const preds = predPayload.pm25.predictions;
      const nowMs = Date.now();
      let anchorIdx = times.findIndex((t) => new Date(t).getTime() > nowMs);
      if (anchorIdx <= 0) anchorIdx = Math.max(0, times.length - preds.length);

      for (let i = 0; i < preds.length && anchorIdx + i < times.length; i++) {
        aiSeries[anchorIdx + i] = preds[i].predicted;
        aiUpper[anchorIdx + i] = preds[i].upper;
      }
    }

    const datasets = [
      {
        label: "PM2.5 (µg/m³)",
        data: pm25,
        borderColor: "#C8A96B",
        backgroundColor: "rgba(200, 169, 107, 0.12)",
        tension: 0.3,
        fill: true,
        spanGaps: false,
        pointRadius: 0,
        borderWidth: 2,
        yAxisID: "y"
      },
      {
        label: "PM10 (µg/m³)",
        data: pm10,
        borderColor: "#6550A0",
        backgroundColor: "rgba(101, 80, 160, 0.06)",
        tension: 0.3,
        fill: true,
        spanGaps: false,
        pointRadius: 0,
        borderWidth: 2,
        yAxisID: "y"
      },
      {
        label: "AI 24h Forecast PM2.5",
        data: aiSeries,
        borderColor: "#4ade80",
        borderDash: [5, 4],
        tension: 0.3,
        fill: false,
        pointRadius: 0,
        borderWidth: 2,
        yAxisID: "y"
      },
      {
        label: "90% Confidence Upper",
        data: aiUpper,
        borderColor: "rgba(74, 222, 128, 0.25)",
        borderDash: [2, 3],
        tension: 0.3,
        fill: false,
        pointRadius: 0,
        borderWidth: 1,
        yAxisID: "y"
      }
    ];

    if (wxOverlay === "wind") {
      datasets.push({
        label: "Wind Speed (km/h)",
        data: windArr,
        borderColor: "#38bdf8",
        tension: 0.3,
        fill: false,
        pointRadius: 0,
        borderWidth: 1.8,
        yAxisID: "y1"
      });
    } else if (wxOverlay === "humidity") {
      datasets.push({
        label: "Relative Humidity (%)",
        data: humArr,
        borderColor: "#38bdf8",
        tension: 0.3,
        fill: false,
        pointRadius: 0,
        borderWidth: 1.8,
        yAxisID: "y1"
      });
    }

    const scales = {
      x: {
        ticks: { color: "#929CAB", maxTicksLimit: 12, font: { size: 10 } },
        grid: { color: "rgba(37, 47, 61, 0.6)" }
      },
      y: {
        ticks: { color: "#929CAB" },
        grid: { color: "rgba(37, 47, 61, 0.6)" },
        title: { display: true, text: "µg/m³", color: "#929CAB" }
      }
    };

    if (wxOverlay !== "none") {
      scales.y1 = {
        position: "right",
        grid: { drawOnChartArea: false },
        ticks: { color: "#38bdf8" },
        title: {
          display: true,
          text: wxOverlay === "wind" ? "km/h" : "%",
          color: "#38bdf8"
        }
      };
    }

    const ctx = document.getElementById("pm-chart").getContext("2d");
    if (chart) chart.destroy();

    chart = new Chart(ctx, {
      type: "line",
      data: { labels: baseLabels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { labels: { color: "#D9E0E8", font: { family: "Manrope" } } },
          tooltip: {
            backgroundColor: "#101827",
            titleColor: "#F4F3EF",
            bodyColor: "#D9E0E8",
            borderColor: "#252F3D",
            borderWidth: 1
          }
        },
        scales
      }
    });

    $("#chart-meta").textContent = `Location: ${aqPayload.location.name} · Window: ${times.length}h · Source: Open-Meteo Hourly + AIRAWARE Damped-Trend Forecaster · Model estimates, not regulatory measurements.`;

    const stats = aqPayload.statistics?.pm25;
    if (stats && stats.count > 0) {
      $("#pm25-stats-summary").textContent =
        `PM2.5 Stats (${stats.count}h, ${stats.missingCount} missing): Min ${stats.min} · Median ${stats.median} · Mean ${stats.mean} · Max ${stats.max} µg/m³`;
    }
    const corr = aqPayload.statistics?.weatherCorrelations;
    if (corr) {
      const fmtCorr = (c) => (c?.r != null ? `${c.r} (${c.strength})` : "n/a");
      $("#wx-corr-summary").textContent =
        `Correlations: Wind r=${fmtCorr(corr.pm25VsWind)} · Humidity r=${fmtCorr(corr.pm25VsHumidity)} · Temp r=${fmtCorr(corr.pm25VsTemp)}`;
    }

    if (predPayload && predPayload.pm25) {
      const p = predPayload.pm25;
      const trendLabel =
        p.trendDirection === "rising"
          ? "Rising"
          : p.trendDirection === "falling"
          ? "Improving (Falling)"
          : p.trendDirection === "stable"
          ? "Stable"
          : "Insufficient Data";
      $("#pred-trend").textContent = trendLabel;
      $("#pred-slope").textContent = `Slope: ${p.slopePerHour >= 0 ? "+" : ""}${p.slopePerHour} µg/m³/hr`;
      $("#pred-peak").textContent = p.peakPredicted ? `${p.peakPredicted.predicted} µg/m³` : "—";
      $("#pred-peak-aqi").textContent = p.peakPredictedAqi != null ? `Projected US AQI: ${p.peakPredictedAqi} (+${p.peakPredicted.stepHours}h)` : "—";
      $("#pred-confidence").textContent = p.confidence != null ? `${Math.round(p.confidence * 100)}%` : "—";
      $("#pred-rmse").textContent = p.rmse != null ? `Residual RMSE: ${p.rmse} µg/m³` : "—";

      const anomalies = p.anomalies || [];
      $("#pred-anomalies-count").textContent = `${anomalies.length} Detected`;
      $("#pred-anomalies-detail").textContent =
        anomalies.length > 0
          ? `Latest: ${anomalies[anomalies.length - 1].value} µg/m³ (z=${anomalies[anomalies.length - 1].zScore})`
          : "No statistical spikes in past 48h window";
    }
  }

  // ---------- Community Sensor Network (Firebase + Locations API) ----------
  async function refreshLocationsAndRegistry() {
    try {
      let communityDocs = [];
      if (window.AIRAWARE_FIREBASE) {
        try {
          communityDocs = await window.AIRAWARE_FIREBASE.loadPublicSensors(50);
        } catch (err) {
          console.warn("Public sensor query fallback:", err.message);
        }
      }

      if (currentUser && window.AIRAWARE_FIREBASE) {
        try {
          myNodes = await window.AIRAWARE_FIREBASE.loadMySensors(currentUser.uid);
        } catch (err) {
          console.warn("My sensors load warning:", err.message);
          myNodes = [];
        }
      } else {
        myNodes = [];
      }

      const mergedMap = new Map();
      [...myNodes, ...communityDocs].forEach((doc) => {
        const pm25 = doc.lastPm25 ?? null;
        const pm10 = doc.lastPm10 ?? null;
        mergedMap.set(doc.sensorId || doc.id, {
          id: doc.sensorId || doc.id,
          ownerUid: doc.ownerUid,
          name: doc.name,
          lat: doc.latitude,
          lon: doc.longitude,
          type: "community",
          hardwareModel: doc.hardwareModel,
          calibrationStatus: doc.calibrationStatus,
          dataProvenance: doc.dataProvenance || "community_measured",
          qualityScore: doc.qualityScore ?? 70,
          isPublic: doc.isPublic,
          pm25,
          pm10,
          aqi: pm25 != null ? window.pm25ToAqi(pm25) : null,
          source: doc.contributorLabel || "Citizen Contributor",
          updated: doc.updatedAt?.toDate ? doc.updatedAt.toDate().toISOString() : new Date().toISOString()
        });
      });

      window.AIRAWARE_SAMPLE_LOCATIONS.forEach((sample) => {
        if (!mergedMap.has(sample.id)) {
          mergedMap.set(sample.id, sample);
        }
      });

      allNodes = Array.from(mergedMap.values());
      renderMapNodes();
      renderRegistryTable();
      updateMySensorsDropdown();
    } catch (err) {
      console.error("Failed to refresh network locations:", err);
    }
  }

  function updateMySensorsDropdown() {
    const sel = $("#reading-sensor-select");
    if (!sel) return;
    if (!currentUser) {
      sel.innerHTML = `<option value="">Sign in with Google to select your node</option>`;
      return;
    }
    if (myNodes.length === 0) {
      sel.innerHTML = `<option value="">Register a node on the left first</option>`;
      return;
    }
    sel.innerHTML = myNodes
      .map(
        (n) =>
          `<option value="${escapeHtml(n.sensorId || n.id)}" data-public="${n.isPublic !== false}" data-cal="${escapeHtml(
            n.calibrationStatus
          )}">${escapeHtml(n.name)} (${escapeHtml(n.hardwareModel)})</option>`
      )
      .join("");
  }

  function renderRegistryTable() {
    const tbody = $("#registry-tbody");
    const countLabel = $("#registry-count-label");
    if (!tbody) return;

    const communityCount = allNodes.filter((n) => n.dataProvenance === "community_measured").length;
    countLabel.textContent = `${allNodes.length} total nodes · ${communityCount} community · ${allNodes.length - communityCount} simulated demo`;

    tbody.innerHTML = allNodes
      .map((n) => {
        const isMine = currentUser && n.ownerUid === currentUser.uid;
        const provLabel = n.dataProvenance === "community_measured" ? "Community" : "Simulated Demo";
        const aqiDisplay = n.aqi != null ? `${n.aqi} (${window.getAqiCategory(n.aqi).label})` : "—";
        const actionHtml = isMine
          ? `<button type="button" class="cd-btn-link" data-history-sensor="${escapeHtml(n.id)}" data-history-name="${escapeHtml(n.name)}">History</button> <button type="button" class="cd-btn-danger-sm" data-delete-sensor="${escapeHtml(n.id)}">Remove</button>`
          : n.dataProvenance === "community_measured"
          ? `<button type="button" class="cd-btn-link" data-history-sensor="${escapeHtml(n.id)}" data-history-name="${escapeHtml(n.name)}">History</button> <button type="button" class="cd-btn-link" data-focus-lat="${n.lat}" data-focus-lon="${n.lon}" data-focus-name="${escapeHtml(n.name)}">Inspect</button>`
          : `<button type="button" class="cd-btn-link" data-focus-lat="${n.lat}" data-focus-lon="${n.lon}" data-focus-name="${escapeHtml(n.name)}">Inspect</button>`;

        return `
        <tr>
          <td><strong>${escapeHtml(n.name)}</strong></td>
          <td>${escapeHtml(n.hardwareModel || n.type)}</td>
          <td>${escapeHtml(provLabel)}</td>
          <td>${escapeHtml(n.calibrationStatus || "uncalibrated")}</td>
          <td class="num">${n.qualityScore != null ? n.qualityScore + "/100" : "—"}</td>
          <td class="num">${n.pm25 != null ? Number(n.pm25).toFixed(1) : "—"}</td>
          <td class="num">${n.pm10 != null ? Number(n.pm10).toFixed(1) : "—"}</td>
          <td class="num">${escapeHtml(aqiDisplay)}</td>
          <td>${actionHtml}</td>
        </tr>`;
      })
      .join("");
  }

  async function runRegionalComparison() {
    const cityA = $("#compare-city-a").value.trim() || "Delhi";
    const cityB = $("#compare-city-b").value.trim() || "London";
    const container = $("#compare-results");
    const btn = $("#compare-btn");
    btn.disabled = true;
    btn.textContent = "Comparing…";
    try {
      const res = await fetch(`/api/v1/compare?cityA=${encodeURIComponent(cityA)}&cityB=${encodeURIComponent(cityB)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Comparison failed");

      const [a, b] = data.comparison;
      container.innerHTML = `
        <table class="registry-table">
          <thead>
            <tr>
              <th>City</th>
              <th class="num">US AQI</th>
              <th>Category</th>
              <th class="num">PM2.5</th>
              <th class="num">PM10</th>
              <th class="num">24h Mean PM2.5</th>
              <th class="num">Wind</th>
              <th class="num">Temp</th>
              <th class="num">AOD 550nm</th>
            </tr>
          </thead>
          <tbody>
            ${[a, b]
              .map(
                (c) => `
              <tr>
                <td><strong>${escapeHtml(c.location.name)}</strong></td>
                <td class="num">${c.usAqi ?? "—"}</td>
                <td>${escapeHtml(c.category)}</td>
                <td class="num">${c.pm25 != null ? c.pm25.toFixed(1) + " µg/m³" : "—"}</td>
                <td class="num">${c.pm10 != null ? c.pm10.toFixed(1) + " µg/m³" : "—"}</td>
                <td class="num">${c.stats24hPm25?.mean != null ? c.stats24hPm25.mean + " µg/m³" : "—"}</td>
                <td class="num">${c.windSpeedKmh != null ? c.windSpeedKmh.toFixed(1) + " km/h" : "—"}</td>
                <td class="num">${c.temperatureC != null ? c.temperatureC.toFixed(1) + " °C" : "—"}</td>
                <td class="num">${c.aod550nm != null ? c.aod550nm.toFixed(2) : "—"}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
        <p class="data-source">Delta: PM2.5 ${data.delta.pm25Diff != null ? (data.delta.pm25Diff > 0 ? "+" : "") + data.delta.pm25Diff + " µg/m³" : "—"} · AQI ${data.delta.aqiDiff != null ? (data.delta.aqiDiff > 0 ? "+" : "") + data.delta.aqiDiff : "—"} · Source: Open-Meteo Public Models</p>
      `;
    } catch (err) {
      container.innerHTML = `<p class="mono-meta">Comparison error: ${escapeHtml(err.message)}</p>`;
    } finally {
      btn.disabled = false;
      btn.textContent = "Compare";
    }
  }

  async function viewSensorHistory(sensorId, sensorName) {
    const panel = $("#sensor-history-panel");
    const title = $("#sensor-history-title");
    const body = $("#sensor-history-body");
    panel.classList.remove("hidden");
    title.textContent = `Contribution History · ${sensorName}`;
    body.innerHTML = `<p class="mono-meta">Loading observations from Firestore…</p>`;
    try {
      const readings = await window.AIRAWARE_FIREBASE.loadSensorReadings(sensorId, 15);
      if (!readings || readings.length === 0) {
        body.innerHTML = `<p class="mono-meta">No observations submitted for this node yet.</p>`;
        return;
      }
      body.innerHTML = `
        <table class="registry-table">
          <thead>
            <tr>
              <th>Recorded</th>
              <th class="num">PM2.5</th>
              <th class="num">PM10</th>
              <th class="num">Temp</th>
              <th class="num">Humidity</th>
              <th class="num">Confidence</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            ${readings
              .map((r) => {
                const ts = r.recordedAt?.toDate ? r.recordedAt.toDate().toISOString() : null;
                return `
                <tr>
                  <td>${formatTime(ts)}</td>
                  <td class="num">${r.pm25} µg/m³</td>
                  <td class="num">${r.pm10} µg/m³</td>
                  <td class="num">${r.temperatureC != null ? r.temperatureC + " °C" : "—"}</td>
                  <td class="num">${r.humidityPct != null ? r.humidityPct + "%" : "—"}</td>
                  <td class="num">${r.confidence != null ? Math.round(r.confidence * 100) + "%" : "—"}</td>
                  <td>${escapeHtml(r.notes || "—")}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    } catch (err) {
      body.innerHTML = `<p class="mono-meta">Unable to load sensor history: ${escapeHtml(err.message)}</p>`;
    }
  }

  async function initCommunityAuth() {
    if (!window.AIRAWARE_FIREBASE) return;
    await window.AIRAWARE_FIREBASE.subscribeAuth((user) => {
      currentUser = user;
      const label = $("#auth-user-label");
      const signInBtn = $("#google-signin-btn");
      const signOutBtn = $("#google-signout-btn");

      if (user) {
        label.textContent = `Signed in as ${user.displayName || user.email} · Verified contributor`;
        signInBtn.classList.add("hidden");
        signOutBtn.classList.remove("hidden");
      } else {
        label.textContent = "Sign in with Google to register hardware nodes and publish verified community readings.";
        signInBtn.classList.remove("hidden");
        signOutBtn.classList.add("hidden");
      }
      refreshLocationsAndRegistry();
    });
  }

  // ---------- Open API Explorer ----------
  async function runApiExplorerRequest() {
    const out = $("#api-response-output");
    const btn = $("#run-api-btn");
    btn.disabled = true;
    btn.textContent = "Fetching…";
    out.textContent = "Loading live JSON response…";
    try {
      const res = await fetch(selectedApiEndpoint);
      const json = await res.json();
      out.textContent = JSON.stringify(json, null, 2);
    } catch (err) {
      out.textContent = JSON.stringify({ error: err.message || "Request failed" }, null, 2);
    } finally {
      btn.disabled = false;
      btn.textContent = "Run Request";
    }
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    $("#search-btn").addEventListener("click", () => analyzeLocation($("#location-input").value));
    $("#location-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") analyzeLocation($("#location-input").value);
    });

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const city = btn.getAttribute("data-city");
        $("#location-input").value = city;
        analyzeLocation(city);
      });
    });

    $("#contribute-btn").addEventListener("click", () => {
      document.getElementById("sensors").scrollIntoView({ behavior: "smooth" });
      $("#sensor-name").focus();
    });

    document.querySelectorAll("[data-node-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-node-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeNodeFilter = btn.getAttribute("data-node-filter");
        renderMapNodes();
      });
    });

    document.querySelectorAll("[data-sat-layer]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-sat-layer]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        applySatelliteOverlay(btn.getAttribute("data-sat-layer"));
      });
    });

    $("#toggle-plume-btn").addEventListener("click", () => {
      showPlume = !showPlume;
      $("#toggle-plume-btn").classList.toggle("active", showPlume);
      $("#toggle-plume-btn").textContent = showPlume ? "Hide Plume Radius" : "Show Plume Radius";
      renderMapNodes();
    });

    $("#google-signin-btn").addEventListener("click", async () => {
      hideAlert("#sensor-feedback");
      try {
        await window.AIRAWARE_FIREBASE.signInWithGoogle();
      } catch (err) {
        showAlert("#sensor-feedback", `Sign-in cancelled or failed: ${err.message}`, "error");
      }
    });

    $("#google-signout-btn").addEventListener("click", async () => {
      await window.AIRAWARE_FIREBASE.logOut();
      hideAlert("#sensor-feedback");
    });

    $("#autofill-coords-btn").addEventListener("click", () => {
      $("#sensor-lat").value = lastAnalyzedLocation.latitude.toFixed(4);
      $("#sensor-lon").value = lastAnalyzedLocation.longitude.toFixed(4);
      if (!$("#sensor-name").value) {
        $("#sensor-name").value = `${lastAnalyzedLocation.name.split(",")[0]} Community Node`;
      }
    });

    $("#register-sensor-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert("#sensor-feedback");
      const btn = $("#register-sensor-submit");
      btn.disabled = true;
      btn.textContent = "Registering…";
      try {
        const created = await window.AIRAWARE_FIREBASE.registerCommunitySensor({
          name: $("#sensor-name").value,
          latitude: $("#sensor-lat").value,
          longitude: $("#sensor-lon").value,
          hardwareModel: $("#sensor-hardware").value,
          calibrationStatus: $("#sensor-calibration").value,
          elevationM: $("#sensor-elevation").value,
          isPublic: $("#sensor-public").checked
        });
        showAlert("#sensor-feedback", `Registered community sensor "${created.name}" (${created.sensorId}).`, "success");
        $("#register-sensor-form").reset();
        $("#sensor-public").checked = true;
        await refreshLocationsAndRegistry();
      } catch (err) {
        showAlert("#sensor-feedback", err.message || "Failed to register sensor.", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Register Sensor Node";
      }
    });

    $("#submit-reading-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert("#sensor-feedback");
      const sel = $("#reading-sensor-select");
      const sensorId = sel.value;
      if (!sensorId) {
        showAlert("#sensor-feedback", "Please sign in and register/select a sensor node first.", "error");
        return;
      }
      const opt = sel.options[sel.selectedIndex];
      const isPublic = opt.getAttribute("data-public") !== "false";
      const calibrationStatus = opt.getAttribute("data-cal") || "uncalibrated";

      const btn = $("#submit-reading-submit");
      btn.disabled = true;
      btn.textContent = "Submitting…";
      try {
        const res = await window.AIRAWARE_FIREBASE.submitSensorReading({
          sensorId,
          isPublic,
          calibrationStatus,
          pm25: $("#reading-pm25").value,
          pm10: $("#reading-pm10").value,
          temperatureC: $("#reading-temp").value,
          humidityPct: $("#reading-humidity").value,
          notes: $("#reading-notes").value
        });
        showAlert(
          "#sensor-feedback",
          `Observation logged (${res.readingId}) · Quality score updated to ${res.quality.score}/100 (${res.quality.tier}).`,
          "success"
        );
        $("#reading-pm25").value = "";
        $("#reading-pm10").value = "";
        $("#reading-notes").value = "";
        await refreshLocationsAndRegistry();
      } catch (err) {
        showAlert("#sensor-feedback", err.message || "Failed to submit reading.", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Submit Reading";
      }
    });

    $("#registry-tbody").addEventListener("click", async (e) => {
      const delBtn = e.target.closest("[data-delete-sensor]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-delete-sensor");
        delBtn.disabled = true;
        try {
          await window.AIRAWARE_FIREBASE.removeSensor(id);
          showAlert("#sensor-feedback", `Removed sensor node ${id}.`, "success");
          await refreshLocationsAndRegistry();
        } catch (err) {
          showAlert("#sensor-feedback", err.message || "Unable to remove sensor.", "error");
          delBtn.disabled = false;
        }
        return;
      }

      const histBtn = e.target.closest("[data-history-sensor]");
      if (histBtn) {
        viewSensorHistory(
          histBtn.getAttribute("data-history-sensor"),
          histBtn.getAttribute("data-history-name")
        );
        return;
      }

      const focusBtn = e.target.closest("[data-focus-lat]");
      if (focusBtn) {
        const lat = focusBtn.getAttribute("data-focus-lat");
        const lon = focusBtn.getAttribute("data-focus-lon");
        const name = focusBtn.getAttribute("data-focus-name");
        $("#location-input").value = `${lat},${lon}`;
        document.getElementById("search-section").scrollIntoView({ behavior: "smooth" });
        analyzeLocation(`${lat},${lon}`);
        showAlert("#search-alert", `Inspecting coordinates near ${name}.`, "info");
      }
    });

    $("#close-history-btn").addEventListener("click", () => {
      $("#sensor-history-panel").classList.add("hidden");
    });

    document.querySelectorAll("[data-range-hours]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-range-hours]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        chartRangeHours = Number(btn.getAttribute("data-range-hours")) || 96;
        renderAnalyticsAndPredictions(lastAqPayload, lastPredPayload);
      });
    });

    document.querySelectorAll("[data-wx-overlay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-wx-overlay]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        wxOverlay = btn.getAttribute("data-wx-overlay");
        renderAnalyticsAndPredictions(lastAqPayload, lastPredPayload);
      });
    });

    $("#compare-btn").addEventListener("click", runRegionalComparison);

    document.querySelectorAll(".api-endpoint-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".api-endpoint-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedApiEndpoint = btn.getAttribute("data-endpoint");
        $("#api-curl-preview").textContent = `curl "${window.location.origin}${selectedApiEndpoint}"`;
        runApiExplorerRequest();
      });
    });

    $("#run-api-btn").addEventListener("click", runApiExplorerRequest);
  }

  // ---------- Boot ----------
  function init() {
    initMap();
    allNodes = [...window.AIRAWARE_SAMPLE_LOCATIONS];
    renderMapNodes();
    renderRegistryTable();
    bindEvents();
    initCommunityAuth();

    $("#location-input").value = "Delhi";
    analyzeLocation("Delhi");
    runRegionalComparison();
    $("#api-curl-preview").textContent = `curl "${window.location.origin}${selectedApiEndpoint}"`;

    const progressEl = $("#cd-scroll-progress");
    if (progressEl) {
      window.addEventListener(
        "scroll",
        () => {
          const docH = document.documentElement.scrollHeight - window.innerHeight;
          const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
          progressEl.style.width = `${pct.toFixed(1)}%`;
        },
        { passive: true }
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
