/**
 * AIRAWARE Firebase Client (Web Modular SDK v11.4.0 via CDN ESM)
 * Handles Google Auth, connection check, community sensor registration,
 * reading submissions, and structured Firestore error reporting.
 */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js";

const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
};

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let initPromise = null;

function handleFirestoreError(error, operationType, path) {
  const user = auth ? auth.currentUser : null;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid || null,
      email: user?.email || null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId || null,
      providerInfo:
        user?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email
        })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

export async function initFirebase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const res = await fetch("/firebase-applet-config.json");
    if (!res.ok) {
      throw new Error("Unable to load firebase-applet-config.json");
    }
    const cfg = await res.json();
    app = getApps().length ? getApp() : initializeApp(cfg);
    auth = getAuth(app);
    db = getFirestore(app, cfg.firestoreDatabaseId);
    googleProvider = new GoogleAuthProvider();
    testConnection();
    return { app, auth, db };
  })();
  return initPromise;
}

export async function subscribeAuth(callback) {
  await initFirebase();
  return onAuthStateChanged(auth, async (user) => {
    if (user && user.emailVerified) {
      try {
        await syncUserProfile(user);
      } catch (err) {
        console.warn("User profile sync warning:", err.message);
      }
    }
    callback(user);
  });
}

export async function signInWithGoogle() {
  await initFirebase();
  return signInWithPopup(auth, googleProvider);
}

export async function logOut() {
  await initFirebase();
  return signOut(auth);
}

async function syncUserProfile(user) {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  const displayName = (user.displayName || user.email?.split("@")[0] || "Citizen Scientist").slice(0, 80);
  const email = (user.email || "").slice(0, 160);
  if (!email) return;

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        organization: "AIRAWARE Community",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function sanitizeId(raw) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 56);
  return cleaned.length >= 3 ? cleaned : `node-${Date.now().toString(36)}`;
}

export async function loadPublicSensors(maxCount = 50) {
  await initFirebase();
  const path = "sensors";
  try {
    const q = query(
      collection(db, path),
      where("isPublic", "==", true),
      limit(Math.min(50, Math.max(1, maxCount)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMySensors(uid) {
  await initFirebase();
  if (!uid) return [];
  const path = "sensors";
  try {
    const q = query(collection(db, path), where("ownerUid", "==", uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerCommunitySensor(payload) {
  await initFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in with Google to register a sensor.");

  const sensorId = sanitizeId(payload.sensorId || `cd-${Date.now().toString(36)}`);
  const name = String(payload.name || "").trim().slice(0, 100);
  if (name.length < 2) throw new Error("Station name must be at least 2 characters.");

  const latitude = Number(payload.latitude);
  const longitude = Number(payload.longitude);
  if (isNaN(latitude) || latitude < -90 || latitude > 90) {
    throw new Error("Latitude must be between -90 and 90.");
  }
  if (isNaN(longitude) || longitude < -180 || longitude > 180) {
    throw new Error("Longitude must be between -180 and 180.");
  }

  const allowedModels = [
    "ESP32 + PMS5003 + BME280",
    "ESP32 + SDS011 + DHT22",
    "ESP32 + SPS30 + SHT45",
    "LoRaWAN Environmental Node",
    "Virtual / Reference Proxy"
  ];
  const hardwareModel = allowedModels.includes(payload.hardwareModel)
    ? payload.hardwareModel
    : allowedModels[0];

  const allowedCal = ["uncalibrated", "co_located", "factory_calibrated"];
  const calibrationStatus = allowedCal.includes(payload.calibrationStatus)
    ? payload.calibrationStatus
    : "uncalibrated";

  const quality = window.AIRAWARE_SCIENCE.computeDataQualityScore({
    calibrationStatus,
    dataProvenance: "community_measured",
    pm25: payload.initialPm25 ?? null,
    pm10: payload.initialPm10 ?? null,
    humidity: null
  });

  const contributorLabel = (user.displayName || "Citizen Contributor")
    .replace(/[^\w\s.-]/g, "")
    .trim()
    .slice(0, 64) || "Citizen Contributor";

  const docData = {
    sensorId,
    ownerUid: user.uid,
    contributorLabel,
    name,
    hardwareModel,
    latitude,
    longitude,
    status: "active",
    calibrationStatus,
    dataProvenance: "community_measured",
    qualityScore: quality.score,
    isPublic: payload.isPublic !== false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (payload.elevationM !== "" && payload.elevationM != null && !isNaN(Number(payload.elevationM))) {
    docData.elevationM = Math.max(-500, Math.min(9000, Number(payload.elevationM)));
  }

  const path = `sensors/${sensorId}`;
  try {
    await setDoc(doc(db, "sensors", sensorId), docData);
    return { id: sensorId, ...docData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitSensorReading({ sensorId, isPublic, calibrationStatus, pm25, pm10, temperatureC, humidityPct, notes }) {
  await initFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in with Google to submit a reading.");

  const cleanSensorId = sanitizeId(sensorId);
  const pm25Num = Number(pm25);
  const pm10Num = Number(pm10);
  if (isNaN(pm25Num) || pm25Num < 0 || pm25Num > 1500) {
    throw new Error("PM2.5 must be between 0 and 1500 µg/m³.");
  }
  if (isNaN(pm10Num) || pm10Num < 0 || pm10Num > 2500) {
    throw new Error("PM10 must be between 0 and 2500 µg/m³.");
  }

  const quality = window.AIRAWARE_SCIENCE.computeDataQualityScore({
    calibrationStatus: calibrationStatus || "uncalibrated",
    dataProvenance: "community_measured",
    pm25: pm25Num,
    pm10: pm10Num,
    humidity: humidityPct !== "" && humidityPct != null ? Number(humidityPct) : null
  });

  const readingId = `obs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const readingDoc = {
    sensorId: cleanSensorId,
    ownerUid: user.uid,
    isPublic: isPublic !== false,
    pm25: pm25Num,
    pm10: pm10Num,
    dataProvenance: "community_measured",
    confidence: Number((quality.score / 100).toFixed(2)),
    recordedAt: serverTimestamp()
  };

  if (temperatureC !== "" && temperatureC != null && !isNaN(Number(temperatureC))) {
    readingDoc.temperatureC = Math.max(-60, Math.min(70, Number(temperatureC)));
  }
  if (humidityPct !== "" && humidityPct != null && !isNaN(Number(humidityPct))) {
    readingDoc.humidityPct = Math.max(0, Math.min(100, Number(humidityPct)));
  }
  const trimmedNotes = String(notes || "").trim().slice(0, 240);
  if (trimmedNotes) {
    readingDoc.notes = trimmedNotes;
  }

  const readingPath = `sensors/${cleanSensorId}/readings/${readingId}`;
  try {
    await setDoc(doc(db, "sensors", cleanSensorId, "readings", readingId), readingDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, readingPath);
  }

  const sensorPatch = {
    lastPm25: pm25Num,
    lastPm10: pm10Num,
    qualityScore: quality.score,
    updatedAt: serverTimestamp()
  };
  if (readingDoc.temperatureC != null) sensorPatch.lastTempC = readingDoc.temperatureC;
  if (readingDoc.humidityPct != null) sensorPatch.lastHumidity = readingDoc.humidityPct;

  const sensorPath = `sensors/${cleanSensorId}`;
  try {
    await updateDoc(doc(db, "sensors", cleanSensorId), sensorPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, sensorPath);
  }

  return { readingId, quality, ...readingDoc };
}

export async function loadSensorReadings(sensorId, maxCount = 15) {
  await initFirebase();
  const cleanSensorId = sanitizeId(sensorId);
  const path = `sensors/${cleanSensorId}/readings`;
  try {
    const q = query(
      collection(db, "sensors", cleanSensorId, "readings"),
      where("isPublic", "==", true),
      limit(Math.min(30, Math.max(1, maxCount)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function removeSensor(sensorId) {
  await initFirebase();
  const cleanSensorId = sanitizeId(sensorId);
  const path = `sensors/${cleanSensorId}`;
  try {
    await deleteDoc(doc(db, "sensors", cleanSensorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

window.AIRAWARE_FIREBASE = {
  initFirebase,
  subscribeAuth,
  signInWithGoogle,
  logOut,
  loadPublicSensors,
  loadMySensors,
  registerCommunitySensor,
  submitSensorReading,
  loadSensorReadings,
  removeSensor
};
