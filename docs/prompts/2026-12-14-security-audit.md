# 2026-12-14 — Security audit: rights, JWT, SQL injection, validation

## Context
User asked to audit access rights, JWT, SQL injection and input validation, fix confirmed findings, and record decisions in `docs/AI_REVIEW.md`.

## Actions captured
- Live probes against the running API (rights/IDOR, JWT lifecycle, SQLi, validation).
- Fixes: `authenticate` re-reads user/role from DB; email normalization (trim+lowercase) + format/type validation; duplicate-register race → 409; refresh rotation race closed with conditional `UPDATE ... WHERE revoked_at IS NULL`; LIKE-wildcard escaping; report date validation; service/box validators; nonexistent service in booking → 404 instead of FK 500; production guard for weak JWT secrets.
- Decisions recorded in `docs/AI_REVIEW.md` (16 findings: «исправлено» / «отклонено, потому что…»).

## Verification
- Probes re-run after fixes: stale demoted token → 403, concurrent refresh → 200/401, boxes `q="%"` → total 0, invalid payloads → 400.
