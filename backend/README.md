# Backend

Node.js/Express API skeleton for AutoService.

## Implemented patterns (skeleton)
- MySQL pool: `src/db/pool.js`
- JWT auth middleware: `src/middleware/auth.js`
- RBAC helper: `authorize(...)`
- Booking race-condition protection: `src/services/bookingService.js` (transaction + `SELECT ... FOR UPDATE` + overlap check + `409`)
- Status state machine: `src/services/statusMachine.js`
- SQL report + CSV export skeleton: `src/routes/reports.js`

## To implement next
- `/api/auth/register|login|refresh|logout` with password hashing and `refresh_tokens` table.
- `/api/services` and `/api/boxes` CRUD for staff.
- Input validation (e.g. zod/joi/express-validator).
- Tests for concurrent booking, IDOR, refresh flow, and status transitions.

## Setup
```powershell
Copy-Item ..\.env.example ..\.env
npm install
npm run dev
```
