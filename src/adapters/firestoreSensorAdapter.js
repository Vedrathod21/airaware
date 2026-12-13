/**
 * AIRAWARE Layer 02 Provider Adapter — Firestore Public Community Sensor Registry
 * Reads public sensor metadata without exposing private contributor emails or PII.
 */

const fs = require("fs");
const path = require("path");
const science = require("../../js/data.js");

function readFirebaseConfig() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, "../../firebase-applet-config.json"), "utf8");
    return JSON.parse(raw);
  } catch {
    if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_API_KEY) {
      return {
        projectId: process.env.FIREBASE_PROJECT_ID,
        appId: process.env.FIREBASE_APP_ID || "",
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN || `${process.env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
        firestoreDatabaseId: process.env.FIREBASE_FIRESTORE_DATABASE_ID || "(default)",
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "",
        measurementId: process.env.FIREBASE_MEASUREMENT_ID || "",
        oAuthClientId: process.env.FIREBASE_OAUTH_CLIENT_ID || "",
        recaptchaSiteKey: process.env.FIREBASE_RECAPTCHA_SITE_KEY || ""
      };
    }
    return null;
  }
}

async function fetchPublicSensors(limitCount = 50) {
  const cfg = readFirebaseConfig();
  if (!cfg || !cfg.projectId || !cfg.firestoreDatabaseId) return [];
  const dbId = cfg.firestoreDatabaseId;
  const endpoint = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${dbId}/documents:runQuery`;
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "sensors" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "isPublic" },
              op: "EQUAL",
              value: { booleanValue: true }
            }
          },
          limit: Math.min(100, Math.max(1, Number(limitCount) || 50))
        }
      })
    });
    if (!resp.ok) return [];
    const rows = await resp.json();
    return rows
      .filter((r) => r.document && r.document.fields)
      .map((r) => {
        const f = r.document.fields;
        const num = (k) =>
          f[k]?.doubleValue != null
            ? Number(f[k].doubleValue)
            : f[k]?.integerValue != null
            ? Number(f[k].integerValue)
            : null;
        const str = (k) => f[k]?.stringValue || null;
        const pm25 = num("lastPm25");
        const pm10 = num("lastPm10");
        const aqi = pm25 != null ? science.pm25ToAqi(pm25) : null;
        return {
          id: str("sensorId") || r.document.name.split("/").pop(),
          name: str("name") || "Community Sensor",
          lat: num("latitude"),
          lon: num("longitude"),
          elevationM: num("elevationM"),
          type: "community",
          status: str("status") || "active",
          hardwareModel: str("hardwareModel") || "ESP32 Node",
          calibrationStatus: str("calibrationStatus") || "uncalibrated",
          dataProvenance: str("dataProvenance") || "community_measured",
          qualityScore: num("qualityScore") ?? 70,
          pm25,
          pm10,
          aqi,
          tempC: num("lastTempC"),
          humidity: num("lastHumidity"),
          source: `Community · ${str("contributorLabel") || "Citizen"}`,
          updated: f.updatedAt?.timestampValue || new Date().toISOString(),
          regulatoryGrade: false
        };
      })
      .filter((s) => s.lat != null && s.lon != null);
  } catch {
    return [];
  }
}

module.exports = {
  fetchPublicSensors,
  readFirebaseConfig
};
