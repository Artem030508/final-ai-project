# Conventions — AutoService AI Final Project

## Stack
- Frontend: React (Vite).
- Backend: Node.js + Express.
- Database: MySQL (`mysql2/promise`).
- Auth: JWT access + refresh tokens.

## General
- Keep secrets only in `.env`; commit `.env.example` only.
- Validate all input on the backend.
- Return consistent JSON errors: `{ "error": "message", "code": "OPTIONAL_CODE" }`.
- Use HTTP status codes correctly: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict/business rule violation.

## Security (mandatory)
- Never trust `user_id`, role, or ownership data from the client/URL alone.
- Enforce IDOR checks in SQL/service layer (e.g. `WHERE id = ? AND user_id = ?` for owner-scoped resources).
- Implement booking creation in a DB transaction with `SELECT ... FOR UPDATE` on the resource row to prevent race conditions.
- Store/track refresh tokens server-side (table/blacklist/rotation) so revoked tokens cannot mint new access tokens.

## Database
- Use parameterized queries only.
- Put schema/migrations in `backend/sql/`.
- Add indexes for frequent filters/joins (`resource_id`, `start_at`, status/date combinations as needed).

## API
- Prefix: `/api`.
- Auth header: `Authorization: Bearer <access_token>`.
- Status transitions must be validated by backend state machine.

## Frontend
- Keep API calls in a small client layer.
- Handle 401 by attempting `/auth/refresh` once, then logout on failure.
- Show user-friendly errors; do not expose stack traces.

## Git / AI workflow
- Commit logical steps; do not commit secrets.
- Record meaningful AI interactions in `docs/AI_LOG.md`.
- Save prompts/exports in `docs/prompts/`.
- Review AI-generated code and note findings in `docs/AI_REVIEW.md`.
