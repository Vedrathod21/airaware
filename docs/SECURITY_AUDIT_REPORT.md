# AIRAWARE — Independent Security & Architecture Audit Report

**Audit Scope:** Full codebase (`server.js`, `src/**/*`, `js/**/*`, `index.html`, `firestore.rules`, `firebase-blueprint.json`, `package.json`)  
**Auditor Role:** Independent Security & Quality Audit Division (Cloud Dynasty Level 03)

---

## 1. Executive Audit Verdict

The evolved AIRAWARE architecture preserves all baseline capabilities while cleanly separating upstream adapters, rate limiting, API telemetry, and zero-trust Firestore rules. Security controls on Firestore and Express static asset routing are verified by static inspection and `@firebase/eslint-plugin-security-rules` linting.

> **Verification Boundary Statement:** Interactive browser UI actions requiring human Google OAuth popup interaction (`signInWithGoogle`, Firestore client write operations via popup token) were **NOT executed** in a headless browser session and are marked accordingly below; Firestore security rules are verified statically and deployed to project `gen-lang-client-0877435925`.

---

## 2. Classified Audit Findings & Remediation Status

### CRITICAL Findings
*None identified in the current codebase.*
- Checked for hardcoded secrets, private keys, or service account JSONs: none exist in repository. Firebase web config (`/firebase-applet-config.json`) contains only public client identifiers required by Firebase Web SDK.

### HIGH Findings (Identified & Remediated During Evolution)
1. **HIGH-01 — Unbounded Upstream Fetch & Missing Rate Limiting on Public `/api/v1/*`**
   - **Issue:** Initial MVP had no per-IP request throttling or upstream timeouts on `/api/v1/*`, creating risk of upstream quota exhaustion against Open-Meteo or event-loop hangs.
   - **Evidence:** `server.js` originally called raw `fetch()` directly without `AbortSignal.timeout` or `rateLimiter`.
   - **Impact:** Denial-of-service / upstream rate-limit blacklisting.
   - **Correction:** Added `src/middleware/rateLimiter.js` (sliding-window 120 req/min/IP returning HTTP 429 + `X-RateLimit-*` headers) and `src/adapters/openMeteoAdapter.js` (`AbortSignal.timeout(10000)`, 1 retry, 5-minute TTL cache).
   - **Verification:** Covered by unit test in `tests/test_aqi.js` (`createRateLimiter sets headers and enforces 429`) and HTTP header checks.

2. **HIGH-02 — Firestore PII Isolation & Orphan Reading Prevention**
   - **Issue:** Community sensor networks risk leaking contributor emails or allowing unauthenticated/cross-user tampering of sensor readings.
   - **Evidence:** Reviewed `firestore.rules` lines 119–207 and `firebase-blueprint.json`.
   - **Impact:** Unauthorized PII disclosure or forged environmental telemetry.
   - **Correction:** Implemented Eight Pillars in `firestore.rules`: default-deny catch-all, `/users/{uid}` `allow list: if false` and owner-only `get/create/update`, strict `keys().hasAll/hasOnly` schema validation, `email_verified == true` requirement for writes, `request.time` timestamp enforcement, Master Gate on `/sensors/{id}/readings/{rid}` checking parent ownership & non-`decommissioned` status, and non-PII `contributorLabel` in `firestoreSensorAdapter.js`.
   - **Verification:** `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`) passes with 0 errors; rules deployed to Firebase project `gen-lang-client-0877435925`.

### MEDIUM Findings (Verified Controls & Residual Notes)
3. **MEDIUM-01 — DOM XSS Prevention on User-Submitted Sensor Names & Notes**
   - **Issue:** Community sensor `name`, `hardwareModel`, `contributorLabel`, and reading `notes` are rendered into Leaflet popups and HTML tables in `js/app.js`.
   - **Evidence:** `js/app.js` lines 33–40 (`escapeHtml`), 123–132 (map popup), 599–609 (registry table), 701–711 (reading history), 645–657 (comparison).
   - **Impact:** Stored XSS if unescaped strings were inserted via `innerHTML`.
   - **Correction:** All user-supplied strings and resolved location names pass through `escapeHtml()`. Numeric fields are validated by both client bounds checks and `firestore.rules`.
   - **Status:** Mitigated.

4. **MEDIUM-02 — Static File Surface Restriction in `server.js`**
   - **Issue:** Serving the repository root (`express.static(__dirname)`) would expose `server.js`, `package.json`, `firestore.rules`, and `tests/`.
   - **Evidence:** `server.js` lines 31–40 only mount `/css`, `/js`, `/firebase-applet-config.json`, and `index.html`.
   - **Status:** Mitigated.

5. **MEDIUM-03 — In-Memory Rate Limiter & Cache Scope (Single-Instance Limitation)**
   - **Issue:** `rateLimiter.js`, `openMeteoAdapter.js` TTL cache, and `apiTelemetry.js` store state in Node.js process memory.
   - **Impact:** In multi-replica deployments (Cloud Run / Kubernetes horizontal scaling), limits and telemetry are per-instance rather than globally shared.
   - **Recommendation (Phase 4+):** Back rate limiting, cache, and telemetry with Redis when scaling horizontally beyond 1 instance.

### LOW / INFO Findings
6. **LOW-01 — Unbounded Client `isPublic` Query Pagination on Large Networks**
   - **Evidence:** Both `loadPublicSensors` (`limit(50)`) and `firestoreSensorAdapter.fetchPublicSensors` (`limit(100)`) bound query size, and `/api/v1/locations` paginates (`page`, `limit <= 100`). When active nodes exceed 100, add Firestore cursor pagination (`startAfter`) + spatial geohash indexing.
7. **INFO-01 — No Automated Browser E2E Suite for Google Auth Popup Flow**
   - **Status:** Explicitly documented as outside headless CLI test scope; requires manual browser verification with a verified Google account.
