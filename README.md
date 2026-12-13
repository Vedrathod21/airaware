# AIRAWARE

**Citizen-Owned Open Environmental Intelligence Network**  
by **Cloud Dynasty**

> Make environmental intelligence accessible to everyone.

## Overview

AIRAWARE is an open environmental intelligence platform that combines:

- Public air-quality datasets (Open-Meteo in this MVP)
- Interactive geographic visualization
- Historical / forecast pollutant charts
- Prototype open API surface
- Cloud Dynasty brand architecture (celestial sovereignty design system)

This repository contains the **Phase 1 software-first MVP**:

1. Professional environmental dashboard
2. Live location search + Open-Meteo integration
3. Dark-themed interactive map with sample community / public sensors
4. PM2.5 / PM10 analytics charts
5. Documented open-API direction
6. Clear scientific disclaimers (low-cost / model data ≠ regulatory grade)

**No hardware required.** Hardware (ESP32 + PM sensors) is planned for Phase 2.

## Design System — Cloud Dynasty

| Token            | HEX       | Role                |
|------------------|-----------|---------------------|
| Infinite Black   | `#030509` | Background          |
| Midnight Navy    | `#080F1D` | Surfaces / footer   |
| Cloud Silver     | `#D9E0E8` | Secondary text      |
| Eternal Ivory    | `#F4F3EF` | Primary text        |
| Dynasty Gold     | `#C8A96B` | Accent / prestige   |
| Cosmic Blue      | `#315D91` | Depth accents       |
| Nebula Violet    | `#6550A0` | Secondary accent    |

Typography: Cormorant Garamond (display), Manrope (body), IBM Plex Mono (labels).

## Quick Start

### Option A — Open directly

Simply open `index.html` in a modern browser.  
(All libraries are loaded via CDN; network access is required for map tiles and Open-Meteo.)

### Option B — Local static server (recommended)

```bash
# Python
python3 -m http.server 8080

# or Node
npx serve .
```

Then visit `http://localhost:8080`.

## Data Sources

| Source              | Use in MVP                          | Notes                                      |
|---------------------|-------------------------------------|--------------------------------------------|
| Open-Meteo Air Quality | Current + hourly PM2.5/PM10/AQI   | Free, no API key, CORS-enabled             |
| Open-Meteo Geocoding | City → coordinates                 | Free                                       |
| Demo markers        | Map illustration                    | Simulated community sensors                |

**Scientific rule:** Model estimates and low-cost sensors must never be presented as regulatory-grade measurements without independent validation and calibration documentation.

## Project Structure

```
airaware/
├── index.html          # Main dashboard
├── css/styles.css      # Cloud Dynasty design system
├── js/
│   ├── data.js         # Sample locations + AQI helpers
│   └── app.js          # Core application logic
├── tests/
│   └── test_aqi.js     # Simple Node-based unit tests
├── docs/               # Additional documentation
└── README.md
```

## Running Tests

```bash
node tests/test_aqi.js
```

Tests cover AQI category mapping and the simplified PM2.5 → US AQI conversion used for display.

## Roadmap (Summary)

1. **Phase 1 (this MVP)** — Dashboard, public data, map, charts, open-API surface  
2. **Phase 2** — ESP32 sensor integration, MQTT, calibration metadata  
3. **Phase 3** — Community registration & sensor network  
4. **Phase 4** — Global heatmaps & satellite layers  
5. **Phase 5** — AI predictive intelligence  
6. **Phase 6** — Global open infrastructure & developer ecosystem  

## Brand & License

Designed under the **Cloud Dynasty** architecture.  
Tagline: *Beyond Boundaries. Beyond Time.*

Project content is intended for open-source release (license to be finalized).  
Data from third-party APIs remains subject to their respective terms.

## Disclaimer

AIRAWARE provides environmental information for awareness and research. It is **not** a medical device or a substitute for official government air-quality alerts. Always consult authoritative sources for health-critical decisions.

---

**CLOUD DYNASTY** · AIRAWARE  
*One vision. Infinite expertise. Unified execution.*
