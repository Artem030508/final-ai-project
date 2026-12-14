# 2026-12-14 — Boxes: search, filter, pagination, images

## Context
User asked to extend the boxes catalog: name search, activity filter, pagination, box images.

## Actions captured
- Backend `GET /api/boxes`: `q`/`search` name search, `isActive` filter, `page`/`limit` (max 100), response `{ data, total, page, limit, totalPages }`; non-staff forced to active boxes; invalid params → 400.
- Added `image_url` column (SQLite/MySQL schemas + migration/backfill in pool adapter), placeholder images `picsum.photos/seed/box-<id>`.
- Frontend `AdminCatalogPage`: debounced search (300 ms), activity filter, page-size selector, pagination controls, box cards with image/badge/toggle.

## Verification
- Live API test for pagination/search/filter/image_url/create/PATCH/invalid params: ALL PASS.
