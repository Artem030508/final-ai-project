# 2026-12-14 — Knex migrations + one-command seed

## Context
User requests: (1) connect migrations (knex), move schema into migration 1, journal table into migration 2 (6 tables total); (2) `npm run seed` — one user per role with working passwords, ≥20 boxes, ≥30 bookings, credentials in README; remove `autoservice.db*` from repo + `.gitignore`.

## Actions captured
- Installed knex; `knexfile.js` (better-sqlite3 default, `DB_CLIENT=mysql2` option); migration 1 = initial schema (5 tables, `hasTable` guards), migration 2 = `booking_status_history`. Server runs `migrate.latest()` at startup; schema-exec removed from `pool.js`; old SQL schema files deleted.
- `scripts/seed.mjs` + `npm run seed`: migrations + idempotent fill (3 role accounts, 24 boxes, 36 bookings). Credentials table added to README.
- Verified `autoservice.db*` not tracked by git; explicit `backend/autoservice.db*` pattern added to `.gitignore`.

## Verification
- Existing DB: both migrations recorded, data intact. Fresh DB: exactly 6 app tables; rollback→latest cycle OK; fresh server boot self-migrates. Seed run 3× — counts stable (24 boxes / 36 seeded bookings); all 3 role logins return 200 via API.
