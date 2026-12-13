# AIRAWARE — Deployment & Operations Guide

## 1. Prerequisites

- **Node.js:** v20+ or v22+ (uses built-in `fetch` and `AbortSignal.timeout`)
- **Firebase Project:** Configured in `/firebase-applet-config.json` with Firestore database ID and Google Authentication enabled.
- **Port:** Server binds to `0.0.0.0:${PORT:-3000}`.

---

## 2. Local Development & Verification

```bash
# Install dependencies
npm install

# Run syntax check, JS validation, and Firestore security rules linting
npm run build
npm run lint

# Run unit tests (AQI, QA/QC, stats, correlations, GIBS, rate limiter, telemetry)
npm test

# Start server on port 3000
npm start
```

Open `http://localhost:3000`.

---

## 3. Deploying Firestore Security Rules

Whenever `/firestore.rules` is modified:
1. Validate locally with ESLint security plugin:
   ```bash
   npx eslint firestore.rules
   ```
2. Deploy rules to Firebase project `gen-lang-client-0877435925` (via Firebase CLI or AI Studio Firebase deploy tool).
3. Verify `/firebase-applet-config.json` matches the target project ID and `firestoreDatabaseId`.

---

## 4. Production Deployment Checklist (Cloud Run / Node Container)

- [ ] Set `PORT=3000` (or platform-injected port; `server.js` reads `process.env.PORT || 3000`).
- [ ] Ensure `app.set("trust proxy", 1)` aligns with reverse proxy hop count so `rateLimiter.js` keys on real client IPs (`X-Forwarded-For`).
- [ ] Confirm Firebase Auth **Authorized Domains** in Firebase Console includes the deployed production hostname so Google `signInWithPopup` succeeds.
- [ ] Confirm `/api/v1/health` returns `200 OK` and `status: "operational"`.
- [ ] Confirm `/api/v1/metrics` is monitored or restricted if deployed behind an internal gateway.
- [ ] Never commit `firebase-applet-config.json`, `.env`, or service account private keys to GitHub (`.gitignore` excludes them; use `firebase-applet-config.example.json` or `FIREBASE_*` environment variables documented in `.env.example`).
- [ ] In Google Cloud Console (**APIs & Services -> Credentials**), restrict the Firebase Web API key by **HTTP referrers** (your production domain + `http://localhost:3000/*`) and restrict APIs to Firebase Auth / Identity Toolkit / Firestore only.
