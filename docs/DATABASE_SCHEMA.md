# AIRAWARE — Database Schema & Persistence Specification

**Current Production Store:** Firebase Firestore (`ai-studio-airaware-e5e7a297-1bfd-474b-bdb7-6e843a758698`)  
**Source of Truth Blueprint:** `/firebase-blueprint.json`  
**Security Enforcement:** `/firestore.rules`

---

## 1. Current Firestore Data Model

### 1.1 `/users/{userId}` (`UserProfile`)
Owner-isolated contributor profile containing PII. List queries are forbidden (`allow list: if false`).

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `uid` | string | `^[a-zA-Z0-9_-]+$`, `== request.auth.uid` | Immutable |
| `displayName` | string | 1–80 chars | Mutable by owner |
| `email` | string | 3–160 chars | Private to owner |
| `organization` | string | Optional, <= 120 chars | Defaults to `"AIRAWARE Community"` |
| `createdAt` | timestamp | `== request.time` on create | Immutable |
| `updatedAt` | timestamp | `== request.time` on write | Server timestamp |

### 1.2 `/sensors/{sensorId}` (`CommunitySensor`)
Publicly queryable (when `isPublic == true`) or owner-accessible sensor node registry.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `sensorId` | string | 3–64 chars, matches doc ID | Immutable |
| `ownerUid` | string | `== request.auth.uid` | Immutable |
| `contributorLabel` | string | 1–64 chars | Non-PII public attribution |
| `name` | string | 2–100 chars | Station name |
| `hardwareModel` | enum | `ESP32 + PMS5003 + BME280`, `ESP32 + SDS011 + DHT22`, `ESP32 + SPS30 + SHT45`, `LoRaWAN Environmental Node`, `Virtual / Reference Proxy` | Strict allowlist |
| `latitude` | number | `-90 <= lat <= 90` | WGS84 |
| `longitude` | number | `-180 <= lon <= 180` | WGS84 |
| `elevationM` | number | Optional, `-500 <= elev <= 9000` | Meters |
| `status` | enum | `active`, `calibrating`, `maintenance`, `decommissioned` | Terminal lock on `decommissioned` |
| `calibrationStatus` | enum | `uncalibrated`, `co_located`, `factory_calibrated` | Feeds Quality Score |
| `dataProvenance` | enum | `community_measured`, `simulated`, `public_reference`, `satellite_estimated` | Explicit scientific provenance |
| `qualityScore` | number | `0 <= score <= 100` | Computed via `computeDataQualityScore` |
| `isPublic` | boolean | Required | Controls public map & REST visibility |
| `lastPm25`, `lastPm10`, `lastTempC`, `lastHumidity` | number | Physical sensor bounds | Snapshot updated with readings |
| `createdAt`, `updatedAt` | timestamp | `== request.time` | Audit timestamps |

### 1.3 `/sensors/{sensorId}/readings/{readingId}` (`SensorReading`)
Immutable append-only environmental observation subcollection protected by the **Master Gate** (`exists` + parent `ownerUid == request.auth.uid` + `status != 'decommissioned'` + `incoming().isPublic == parent.isPublic`).

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `sensorId` | string | Must match parent path `sensorId` | Immutable |
| `ownerUid` | string | `== request.auth.uid` | Immutable |
| `isPublic` | boolean | Mirrors parent `isPublic` | Enables safe `where('isPublic', '==', true)` queries |
| `pm25` | number | `0 <= pm25 <= 1500` | µg/m³ |
| `pm10` | number | `0 <= pm10 <= 2500` | µg/m³ |
| `temperatureC` | number | Optional, `-60 <= T <= 70` | °C |
| `humidityPct` | number | Optional, `0 <= RH <= 100` | % |
| `dataProvenance` | enum | Matches allowed provenance values | Required |
| `confidence` | number | `0 <= confidence <= 1` | Normalized `qualityScore / 100` |
| `notes` | string | Optional, <= 240 chars | Field observation |
| `recordedAt` | timestamp | `== request.time` | Server timestamp; updates disallowed |

---

## 2. Target Global Scale Relational / Time-Series Schema (Phase 4–6 Blueprint)

For multi-billion-row ingestion beyond Firestore quotas, the planned relational evolution uses **PostgreSQL 16 + PostGIS + TimescaleDB**:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE stations (
  station_id         UUID PRIMARY KEY,
  external_id        TEXT UNIQUE NOT NULL,
  owner_uid          TEXT,
  name               TEXT NOT NULL,
  geom               GEOGRAPHY(POINT, 4326) NOT NULL,
  elevation_m        REAL,
  hardware_model     TEXT NOT NULL,
  calibration_status TEXT NOT NULL,
  data_provenance    TEXT NOT NULL,
  regulatory_grade   BOOLEAN NOT NULL DEFAULT FALSE,
  is_public          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_stations_geom ON stations USING GIST (geom);

CREATE TABLE observations (
  recorded_at        TIMESTAMPTZ NOT NULL,
  station_id         UUID NOT NULL REFERENCES stations(station_id),
  pm25               REAL CHECK (pm25 >= 0 AND pm25 <= 1500),
  pm10               REAL CHECK (pm10 >= 0 AND pm10 <= 2500),
  no2                REAL,
  o3                 REAL,
  temperature_c      REAL,
  humidity_pct       REAL CHECK (humidity_pct >= 0 AND humidity_pct <= 100),
  quality_score      SMALLINT CHECK (quality_score BETWEEN 0 AND 100),
  data_provenance    TEXT NOT NULL,
  PRIMARY KEY (station_id, recorded_at)
);
SELECT create_hypertable('observations', 'recorded_at');
```
