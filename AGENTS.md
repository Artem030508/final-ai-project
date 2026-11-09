# AGENTS.md (OpenCode / AI agents)

## Project
AutoService — учебный финальный проект по AI Driven Development. Stack: React + Node.js/Express + MySQL + JWT.

## Read first
- `CONVENTIONS.md`
- `docs/SPEC.md`
- `docs/PLAN.md`

## Mandatory requirements
- Roles: `admin`, `moderator`, `user`; enforce authorization on backend.
- JWT auth: short-lived access token + refresh token; refresh endpoint; server-side refresh tracking/revocation.
- Booking race condition protection: DB transaction + `SELECT ... FOR UPDATE` on the booked resource, overlap check, return `409` on conflict.
- IDOR protection: derive user identity/ownership from JWT; never trust client `user_id`; scope user queries.
- Status transitions: backend state machine.
- SQL reporting: aggregation in SQL; safe parameterized queries.
- AI process docs: keep `docs/AI_LOG.md`, `docs/AI_REVIEW.md`, and `docs/prompts/` updated.

## Safety
- Never commit secrets. Use `.env.example`.
- Prefer minimal, reviewable changes.
- After non-trivial code changes, run relevant lint/typecheck/tests if configured.
