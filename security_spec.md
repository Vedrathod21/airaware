# AIRAWARE Firestore Security Specification

## 1. Data Invariants
1. **Owner-Isolated PII**: `/users/{userId}` documents (containing email) can only be read, created, or updated by `request.auth.uid == userId` with verified email.
2. **Sensor Ownership & Provenance**: Every `/sensors/{sensorId}` document must bind `ownerUid == request.auth.uid`, valid WGS84 coordinates (`-90 <= latitude <= 90`, `-180 <= longitude <= 180`), bounded strings, and valid provenance/calibration enums.
3. **Master Gate on Readings**: A `/sensors/{sensorId}/readings/{readingId}` document cannot be created unless the parent `/sensors/{sensorId}` exists, belongs to `request.auth.uid`, and is not `decommissioned`.
4. **Temporal & Immutable Integrity**: `createdAt`, `updatedAt`, and `recordedAt` must equal `request.time`; `ownerUid`, `sensorId`, and `createdAt` are immutable; readings are append-only (`allow update: if false`).
5. **Terminal State Locking**: Sensors with `status == 'decommissioned'` cannot be updated.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Sensor Create**: Anonymous request to create `/sensors/sensor_1` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting sensor create -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: User A creating `/sensors/sensor_2` with `ownerUid: "user_b"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Valid sensor payload plus unexpected key `isVerified: true` -> `PERMISSION_DENIED` (`keys().hasOnly(...)`).
5. **ID Poisoning**: Document ID > 128 chars or containing `$` / `/` -> `PERMISSION_DENIED` (`isValidId`).
6. **PII Leak Read**: User A reading `/users/user_b` -> `PERMISSION_DENIED`.
7. **Coordinate Out-of-Bounds**: `latitude: 142.5` or `longitude: -300` -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: `createdAt` set to past ISO/Timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Orphan Reading Write**: Creating `/sensors/nonexistent/readings/r1` -> `PERMISSION_DENIED` (`exists(...)`).
10. **Cross-Owner Reading Write**: User B posting to `/sensors/userA_sensor/readings/r1` -> `PERMISSION_DENIED` (`get(...).data.ownerUid == request.auth.uid`).
11. **Decommissioned Sensor Mutation**: Updating a sensor after `status == 'decommissioned'` -> `PERMISSION_DENIED`.
12. **Blanket Private List Scrape**: Querying `/sensors` without `isPublic == true` or `ownerUid == request.auth.uid` filter -> `PERMISSION_DENIED`.
