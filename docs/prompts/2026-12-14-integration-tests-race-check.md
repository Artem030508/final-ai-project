# 2026-12-14 — Integration tests (27) + race-check via real API

## Context
User requests: (1) minimum 15 backend tests (was 2, both statusMachine): access rights/IDOR, status transitions 409, duration from service, concurrent booking, refresh & logout; (2) rewrite `race-booking-check.mjs` to hit the real API with 10 parallel POSTs instead of duplicating booking logic against the DB.

## Actions captured
- `pool.js`: transaction mutex — parallel `BEGIN IMMEDIATE` on the shared SQLite connection previously produced 500s instead of 409.
- `test/api.integration.test.mjs`: 25 tests on an ephemeral port + temp DB (auth/JWT, IDOR, transitions+history, duration, concurrency).
- `race-booking-check.mjs` rewritten: login → first box/service via API → `Promise.all` of 10 POST /api/bookings; exit 0 iff exactly one 201 and nine 409.

## Verification
- `npm test`: 27/27 pass (25 new + 2 statusMachine). Race-check run twice against live server: PASS (1×201, 9×409) both times.
