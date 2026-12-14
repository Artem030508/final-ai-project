# 2026-12-14 — Frontend loading & empty states

## Context
User noted screens showed only errors: nothing while a request is in flight, empty table for an empty list. Request: «Загрузка…» while loading and a message when the list is empty, on every screen.

## Actions captured
- Uniform pattern per list page: `loading` state set in `load()` (reset in `finally`), conditional render loading → empty message → table/grid.
- Applied to Bookings («Записей пока нет.»), Reports (loading / «Нажмите „Загрузить“» / «За выбранный период записей нет.»), AdminUsers, AdminServices, AdminBoxes (empty message existed, loading added), AdminStatusHistory.

## Verification
- `vite build` succeeds; error display unchanged.
