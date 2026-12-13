/**
 * AIRAWARE Core Application
 * Cloud Dynasty Environmental Intelligence Dashboard
 * Uses Open-Meteo Air Quality API (no key, CORS enabled)
 */

(function () {
  "use strict";

  const OPEN_METEO_AQ = "https://air-quality-api.open-meteo.com/v1/air-quality";
  const GEOCODE = "https://geocoding-api.open-meteo.com/v1/search";

  let map = null;
  let chart = null;
  let markersLayer = null;

  // ---------- Utilities ----------
  function $(sel) {
    return document.querySelector(sel);
  }

  function formatTime(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch {
      return iso;
    }
  }

  // ---------- Map ----------
  function initMap() {
    map = L.map("map-container", {
      zoomControl: true,
      attributionControl: true
    }).setView([20, 0], 2);

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 19
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    // Add sample locations
    window.AIRAWARE_SAMPLE_LOCATIONS.forEach((loc) => {
      const cat = getAqiCategory(loc.aqi);
      const marker = L.circleMarker([loc.lat, loc.lon], {
        radius: 9,
        fillColor: cat.color,
        color: "#030509",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9
      });

      marker.bindPopup(`
        <strong>${loc.name}</strong><br/>
        Type: ${loc.type}<br/>
        PM2.5: ${loc.pm25} µg/m³<br/>
        PM10: ${loc.pm10} µg/m³<br/>
        AQI: ${loc.aqi} (${cat.label})<br/>
        Source: ${loc.source}<br/>
        <small>${formatTime(loc.updated)}</small>
      `);

      markersLayer.addLayer(marker);
    });

    // Update hero stats from samples
    const locs = window.AIRAWARE_SAMPLE_LOCATIONS;
    $("#stat-locations").textContent = locs.length;
    const avgPm = Math.round(locs.reduce((s, l) => s + l.pm25, 0) / locs.length);
    $("#stat-pm25").textContent = avgPm;
    const avgAqi = Math.round(locs.reduce((s, l) => s + l.aqi, 0) / locs.length);
    $("#stat-aqi").textContent = avgAqi;
    $("#stat-updated").textContent = "Live demo";
  }

  // ---------- Fetch live data ----------
  async function geocode(query) {
    // If looks like coordinates
    const coordMatch = query.trim().match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
    if (coordMatch) {
      return {
        name: `Location (${coordMatch[1]}, ${coordMatch[2]})`,
        latitude: parseFloat(coordMatch[1]),
        longitude: parseFloat(coordMatch[2])
      };
    }

    const url = `${GEOCODE}?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Geocoding failed");
    const data = await res.json();
    if (!data.results || data.results.length === 0) {
      throw new Error("Location not found");
    }
    const r = data.results[0];
    return {
      name: `${r.name}${r.admin1 ? ", " + r.admin1 : ""}${r.country ? ", " + r.country : ""}`,
      latitude: r.latitude,
      longitude: r.longitude
    };
  }

  async function fetchAirQuality(lat, lon) {
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: "pm2_5,pm10,european_aqi,us_aqi,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide",
      hourly: "pm2_5,pm10,european_aqi,us_aqi",
      timezone: "auto",
      forecast_days: 3
    });
    const res = await fetch(`${OPEN_METEO_AQ}?${params}`);
    if (!res.ok) throw new Error("Air quality API error");
    return res.json();
  }

  function renderCurrent(locationName, data) {
    const panel = $("#current-panel");
    panel.classList.remove("hidden");

    const current = data.current || {};
    const usAqi = current.us_aqi ?? pm25ToAqi(current.pm2_5);
    const cat = getAqiCategory(usAqi || 0);

    const aqiEl = $("#aqi-value");
    aqiEl.textContent = usAqi != null ? Math.round(usAqi) : "—";
    aqiEl.style.color = cat.color;
    $("#aqi-category").textContent = cat.label;
    $("#aqi-category").style.color = cat.color;

    const pollutants = [
      { name: "PM2.5", value: current.pm2_5, unit: "µg/m³" },
      { name: "PM10", value: current.pm10, unit: "µg/m³" },
      { name: "NO₂", value: current.nitrogen_dioxide, unit: "µg/m³" },
      { name: "O₃", value: current.ozone, unit: "µg/m³" },
      { name: "SO₂", value: current.sulphur_dioxide, unit: "µg/m³" },
      { name: "CO", value: current.carbon_monoxide, unit: "µg/m³" }
    ];

    const cards = $("#pollutant-cards");
    cards.innerHTML = pollutants
      .map(
        (p) => `
      <div class="pollutant-card">
        <div class="name">${p.name}</div>
        <div class="value">${p.value != null ? Number(p.value).toFixed(1) : "—"}</div>
        <div class="unit">${p.unit}</div>
      </div>
    `
      )
      .join("");

    // Fly map
    if (map && data.latitude && data.longitude) {
      map.flyTo([data.latitude, data.longitude], 10, { duration: 1.2 });
    }

    // Chart
    renderChart(data, locationName);
  }

  function renderChart(data, locationName) {
    const hourly = data.hourly;
    if (!hourly || !hourly.time) {
      $("#chart-meta").textContent = "No hourly data available.";
      return;
    }

    const labels = hourly.time.map((t) => {
      const d = new Date(t);
      return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit" });
    });

    const pm25 = hourly.pm2_5 || [];
    const pm10 = hourly.pm10 || [];

    const ctx = document.getElementById("pm-chart").getContext("2d");
    if (chart) chart.destroy();

    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "PM2.5 (µg/m³)",
            data: pm25,
            borderColor: "#C8A96B",
            backgroundColor: "rgba(200, 169, 107, 0.12)",
            tension: 0.3,
            fill: true,
            pointRadius: 0,
            borderWidth: 2
          },
          {
            label: "PM10 (µg/m³)",
            data: pm10,
            borderColor: "#6550A0",
            backgroundColor: "rgba(101, 80, 160, 0.08)",
            tension: 0.3,
            fill: true,
            pointRadius: 0,
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            labels: { color: "#D9E0E8", font: { family: "Manrope" } }
          },
          tooltip: {
            backgroundColor: "#101827",
            titleColor: "#F4F3EF",
            bodyColor: "#D9E0E8",
            borderColor: "#252F3D",
            borderWidth: 1
          }
        },
        scales: {
          x: {
            ticks: {
              color: "#929CAB",
              maxTicksLimit: 12,
              font: { size: 10 }
            },
            grid: { color: "rgba(37, 47, 61, 0.6)" }
          },
          y: {
            ticks: { color: "#929CAB" },
            grid: { color: "rgba(37, 47, 61, 0.6)" },
            title: {
              display: true,
              text: "µg/m³",
              color: "#929CAB"
            }
          }
        }
      }
    });

    $("#chart-meta").textContent = `Location: ${locationName} · Source: Open-Meteo · Hourly series (past + forecast) · Values are model estimates, not regulatory measurements.`;
  }

  // ---------- Search handler ----------
  async function handleSearch() {
    const input = $("#location-input");
    const q = input.value.trim();
    if (!q) return;

    const btn = $("#search-btn");
    btn.disabled = true;
    btn.textContent = "Loading…";

    try {
      const loc = await geocode(q);
      const data = await fetchAirQuality(loc.latitude, loc.longitude);
      // Attach coords for map
      data.latitude = loc.latitude;
      data.longitude = loc.longitude;
      renderCurrent(loc.name, data);
    } catch (err) {
      console.error(err);
      alert("Could not load data: " + (err.message || "Unknown error"));
    } finally {
      btn.disabled = false;
      btn.textContent = "Analyze";
    }
  }

  // ---------- Init ----------
  function init() {
    initMap();

    $("#search-btn").addEventListener("click", handleSearch);
    $("#location-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleSearch();
    });

    $("#contribute-btn").addEventListener("click", () => {
      alert(
        "Community Sensor Registration will be available in Phase 3.\n\nFor now, explore the dashboard with public Open-Meteo data and the demo map markers.\n\nAIRAWARE — Make environmental intelligence accessible to everyone."
      );
    });

    // Default load: a major city
    $("#location-input").value = "Delhi";
    handleSearch();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
