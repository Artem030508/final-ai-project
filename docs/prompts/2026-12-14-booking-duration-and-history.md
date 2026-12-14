# 2026-12-14 — Booking end from service duration + status history journal

## Context
Two consecutive user requests: (1) client picks service + start time, server computes end = start + `duration_min`, remove «Конец» field from the form; (2) audit journal for status changes (who/when/booking/old→new) written in the same transaction as the status update, admin screen for the journal.

## Actions captured
- Backend: `endAt` no longer accepted; `bookingService` computes `end_at` from the service row inside the transaction; frontend form field «Конец» removed.
- Added `booking_status_history` table; `changeStatus` now does UPDATE + INSERT journal in one transaction (rollback on any error); `GET /api/bookings/status-history` (admin only) + `AdminStatusHistoryPage` screen.

## Verification
- Live: Diagnostics 45 min from 09:00 → end 09:45 stored; bogus client endAt ignored; invalid transition → 409 with zero journal rows; valid transitions logged with actor; user → 403 on journal endpoint.
