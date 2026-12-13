# AIRAWARE — Data Governance & Scientific Provenance Documentation

**Division:** Data Provenance & Ethics Division · Calibration & QA/QC Laboratory  
**Principle:** Radical scientific honesty — every datum carries explicit origin, calibration status, uncertainty, and regulatory disclaimer.

---

## 1. Provenance Taxonomy

Every station, observation, and API payload is tagged with `dataProvenance` and `regulatoryGrade: false`:

| Code | Meaning | Example Source | Restrictions |
|---|---|---|---|
| `community_measured` | Citizen-operated low-cost hardware node | Registered ESP32 + PMS5003/SDS011/SPS30 nodes in Firestore | Subject to RH drift >80%; non-regulatory |
| `public_model_estimate` | Gridded atmospheric reanalysis / forecast | Open-Meteo Air Quality (CAMS) & Weather | Spatial smoothing (grid cell avg); non-regulatory |
| `satellite_estimated` | Orbital column optical retrieval | NASA GIBS MODIS Terra AOD / VIIRS | Column extinction, blocked by clouds; **never equated to surface PM2.5** |
| `ai_statistical_forecast` | Derived time-series extrapolation | `forecastPollutantSeries` (damped trend + diurnal harmonic) | Advisory statistical projection with 90% CI bounds |
| `simulated` | Static reference/demo markers | `SAMPLE_LOCATIONS` (`Delhi Central (Demo)`, etc.) | Clearly labeled `(Demo)` and `Simulated Demo Node` |

---

## 2. Data Quality & Confidence Scoring Algorithm (`computeDataQualityScore`)

Located in `js/data.js` and shared across server and browser:

- **Base Score:** `55`
- **Calibration Weight:** `co_located` (`+28`), `factory_calibrated` (`+20`), `uncalibrated` (`+5`)
- **Provenance Weight:** `public_reference` (`+12`), `community_measured` (`+6`), `satellite_estimated` (`+4`), `simulated` (`-5`)
- **Automated QA/QC Penalties & Flags:**
  - **Hygroscopic Growth Bias:** If `humidity > 80%`, `-8` points and flag `"High RH (>80%) hygroscopic aerosol bias risk"`.
  - **Physical Ratio Anomaly:** If `pm10 < pm25 * 0.9`, `-12` points and flag `"PM10 < PM2.5 physical ratio anomaly"`.
  - **Missing Channels:** If `pm25 == null || pm10 == null`, `-10` points and flag `"Incomplete particulate channels"`.
- **Output Tiers:** `>= 80` (*High Confidence*), `60–79` (*Moderate Confidence*), `< 60` (*Indicative / Uncalibrated*).

---

## 3. Satellite & Sensor Non-Regulatory Rules

1. **AOD vs Surface PM2.5:** Satellite Aerosol Optical Depth (550 nm) measures total vertical column light extinction. Boundary-layer height, vertical aerosol profile, relative humidity, and cloud cover prevent 1:1 equivalence with ground PM2.5. Both `/api/v1/airquality`, `/api/v1/satellite`, and `#sat-meta-note` display this rule explicitly.
2. **Low-Cost Optical Particle Counters:** Low-cost laser scattering sensors (PMS5003, SDS011) overestimate mass during high humidity (>80% RH) due to water uptake on particles and drift over time without co-located gravimetric/FEM reference calibration.
3. **Medical & Emergency Disclaimer:** AIRAWARE is for environmental awareness and research; users are explicitly directed to consult official government agencies for health-critical alerts.

---

## 4. Privacy & PII Isolation Policy

- Public API `/api/v1/locations` and public map markers expose **only** `contributorLabel` (sanitized non-PII label), coordinates, hardware stack, calibration state, and readings when `isPublic == true`.
- User email addresses and account details live exclusively in `/users/{userId}`, strictly isolated to the authenticated owner (`request.auth.uid == userId`) with `allow list: if false`.
