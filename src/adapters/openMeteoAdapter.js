/**
 * AIRAWARE Layer 02 Provider Adapter — Open-Meteo (Air Quality, Weather & Geocoding)
 * Includes bounded timeout, transient retry, and TTL response caching.
 */

const OPEN_METEO_AQ = "https://air-quality-api.open-meteo.com/v1/air-quality";
const OPEN_METEO_WEATHER = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_GEOCODE = "https://geocoding-api.open-meteo.com/v1/search";
const NOMINATIM_GEOCODE = "https://nominatim.openstreetmap.org/search";

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  if (cache.size > 250) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function fetchJsonWithRetry(url, retries = 1, headers = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(10000)
      });
      if (!res.ok) {
        const err = new Error(`Upstream HTTP ${res.status}`);
        err.status = res.status >= 500 ? 502 : res.status;
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }
  throw lastErr;
}

function parseCoords(latRaw, lonRaw) {
  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (
    latRaw == null ||
    lonRaw == null ||
    latRaw === "" ||
    lonRaw === "" ||
    isNaN(lat) ||
    isNaN(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }
  return { lat, lon };
}

function formatNominatimDisplayName(displayName, fallback) {
  const parts = String(displayName || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length <= 3) return parts.join(", ");
  return `${parts[0]}, ${parts[parts.length - 3]}, ${parts[parts.length - 1]}`;
}

async function resolveLocation(query) {
  const { lat, lon, city } = query || {};
  const coords = parseCoords(lat, lon);
  if (coords) {
    return {
      name: `Coordinates (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})`,
      latitude: coords.lat,
      longitude: coords.lon
    };
  }
  const cityStr = typeof city === "string" ? city.trim() : "";
  if (!cityStr) {
    const err = new Error("Provide either lat & lon or city query parameter");
    err.status = 400;
    throw err;
  }
  const coordMatch = cityStr.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
  if (coordMatch) {
    const parsed = parseCoords(coordMatch[1], coordMatch[2]);
    if (parsed) {
      return {
        name: `Coordinates (${parsed.lat.toFixed(2)}, ${parsed.lon.toFixed(2)})`,
        latitude: parsed.lat,
        longitude: parsed.lon
      };
    }
  }

  const cacheKey = `geo:${cityStr.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // Primary: Open-Meteo Geocoding
  const omUrl = `${OPEN_METEO_GEOCODE}?name=${encodeURIComponent(cityStr)}&count=1&language=en&format=json`;
  const data = await fetchJsonWithRetry(omUrl, 1).catch(() => ({}));
  if (data.results && data.results.length > 0) {
    const hit = data.results[0];
    const resolved = {
      name: `${hit.name}${hit.admin1 ? ", " + hit.admin1 : ""}${hit.country ? ", " + hit.country : ""}`,
      latitude: hit.latitude,
      longitude: hit.longitude
    };
    setCached(cacheKey, resolved);
    return resolved;
  }

  // Fallback: OpenStreetMap Nominatim for sub-city neighborhoods, wards, and localities
  const nomUrl = `${NOMINATIM_GEOCODE}?q=${encodeURIComponent(cityStr)}&format=jsonv2&limit=1&accept-language=en`;
  const nomHits = await fetchJsonWithRetry(nomUrl, 1, {
    "User-Agent": "AIRAWARE-Environmental-Platform/1.1"
  }).catch(() => []);

  if (Array.isArray(nomHits) && nomHits.length > 0) {
    const hit = nomHits[0];
    const latitude = Number(hit.lat);
    const longitude = Number(hit.lon);
    if (!isNaN(latitude) && !isNaN(longitude)) {
      const resolved = {
        name: formatNominatimDisplayName(hit.display_name, cityStr),
        latitude,
        longitude
      };
      setCached(cacheKey, resolved);
      return resolved;
    }
  }

  const err = new Error(`Location not found: ${cityStr}`);
  err.status = 404;
  throw err;
}

async function fetchAirQuality(lat, lon, { forecastDays = 3, pastDays = 2 } = {}) {
  const key = `aq:${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}:${forecastDays}:${pastDays}`;
  const cached = getCached(key);
  if (cached) return cached;

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "pm2_5,pm10,european_aqi,us_aqi,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide,aerosol_optical_depth,dust,uv_index",
    hourly:
      "pm2_5,pm10,european_aqi,us_aqi,nitrogen_dioxide,ozone,aerosol_optical_depth,dust,uv_index",
    timezone: "auto",
    past_days: String(pastDays),
    forecast_days: String(forecastDays)
  });

  const data = await fetchJsonWithRetry(`${OPEN_METEO_AQ}?${params}`, 1);
  setCached(key, data);
  return data;
}

async function fetchWeather(lat, lon, { forecastDays = 3, pastDays = 2 } = {}) {
  const key = `wx:${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}:${forecastDays}:${pastDays}`;
  const cached = getCached(key);
  if (cached) return cached;

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,shortwave_radiation",
    hourly:
      "temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure,precipitation,cloud_cover,shortwave_radiation",
    timezone: "auto",
    past_days: String(pastDays),
    forecast_days: String(forecastDays)
  });

  const data = await fetchJsonWithRetry(`${OPEN_METEO_WEATHER}?${params}`, 1);
  setCached(key, data);
  return data;
}

function getCacheStats() {
  return { entries: cache.size, ttlSeconds: CACHE_TTL_MS / 1000 };
}

module.exports = {
  parseCoords,
  resolveLocation,
  fetchAirQuality,
  fetchWeather,
  getCacheStats
};
