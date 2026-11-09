# 2026-11-09 — Local run with SQLite

## Context
MySQL not available in environment. Implemented SQLite adapter to test full flow.

## Actions
- Added `better-sqlite3`, created SQLite schema, adapter in `backend/src/db/pool.js`
- Fixed auth/booking for SQLite (date formatting, no NOW()/FOR UPDATE)
- Started backend (4000) and frontend (5173)
- Seeded boxes/services, tested full auth flow, bookings, reports, admin roles
- Verified race condition gives 409 on duplicates

## Verification
- `/api/health` OK
- register/login/me/refresh/logout OK
- booking creation + duplicate → 409
- user can cancel own booking; admin can manage users/roles
- SQL report works
