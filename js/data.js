/**
 * AIRAWARE — Sample / Demo Data
 * Simulated community sensors + known public locations for map demo.
 * Real live data is fetched from Open-Meteo.
 */

window.AIRAWARE_SAMPLE_LOCATIONS = [
  {
    id: "cd-delhi-01",
    name: "Delhi Central (Demo)",
    lat: 28.6139,
    lon: 77.2090,
    type: "community",
    pm25: 92,
    pm10: 148,
    aqi: 168,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-mumbai-01",
    name: "Mumbai Bandra (Demo)",
    lat: 19.0596,
    lon: 72.8295,
    type: "community",
    pm25: 58,
    pm10: 95,
    aqi: 112,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-bangalore-01",
    name: "Bengaluru Koramangala (Demo)",
    lat: 12.9352,
    lon: 77.6245,
    type: "community",
    pm25: 41,
    pm10: 72,
    aqi: 78,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-london-01",
    name: "London Westminster (Demo)",
    lat: 51.4975,
    lon: -0.1357,
    type: "public",
    pm25: 18,
    pm10: 28,
    aqi: 42,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-nyc-01",
    name: "New York Midtown (Demo)",
    lat: 40.7549,
    lon: -73.9840,
    type: "public",
    pm25: 22,
    pm10: 35,
    aqi: 55,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-tokyo-01",
    name: "Tokyo Shibuya (Demo)",
    lat: 35.6595,
    lon: 139.7004,
    type: "public",
    pm25: 15,
    pm10: 24,
    aqi: 38,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-sao-01",
    name: "São Paulo Paulista (Demo)",
    lat: -23.5614,
    lon: -46.6558,
    type: "community",
    pm25: 35,
    pm10: 58,
    aqi: 68,
    source: "simulated",
    updated: new Date().toISOString()
  },
  {
    id: "cd-lagos-01",
    name: "Lagos Island (Demo)",
    lat: 6.4541,
    lon: 3.3947,
    type: "community",
    pm25: 78,
    pm10: 120,
    aqi: 145,
    source: "simulated",
    updated: new Date().toISOString()
  }
];

window.AIRAWARE_AQI_BREAKPOINTS = [
  { max: 50, label: "Good", color: "#4ade80" },
  { max: 100, label: "Moderate", color: "#facc15" },
  { max: 150, label: "Unhealthy for Sensitive Groups", color: "#fb923c" },
  { max: 200, label: "Unhealthy", color: "#f87171" },
  { max: 300, label: "Very Unhealthy", color: "#c084fc" },
  { max: 500, label: "Hazardous", color: "#e11d48" }
];

function getAqiCategory(aqi) {
  for (const b of window.AIRAWARE_AQI_BREAKPOINTS) {
    if (aqi <= b.max) return b;
  }
  return window.AIRAWARE_AQI_BREAKPOINTS[window.AIRAWARE_AQI_BREAKPOINTS.length - 1];
}

/** Approximate US AQI from PM2.5 (µg/m³) — simplified linear segments */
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
