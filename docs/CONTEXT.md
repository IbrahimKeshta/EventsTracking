# Working context

Update this file when you finish a phase or before pushing.

| Field | Value |
|--------|--------|
| **Last updated** | 2026-05-13 |
| **Current phase** | 0–6 implemented in single pass |
| **Branch** | _(set when you branch)_ |
| **App URL (local)** | http://localhost:3000 |
| **Swagger / OpenAPI UI** | http://localhost:3000/api |
| **Postgres (Docker compose)** | Host `localhost:5433` → container `5432`; db `events-tracking`; user `postgres` / `postgres` ([docker-compose.yml](../docker-compose.yml)) |
| **Postgres (.env.example defaults)** | `localhost:5432`, db `events` — adjust `DB_PORT` / `DB_NAME` to match your install (README documents creating `"events-tracking"` when mirroring compose) |

## Environment

Copy [`.env.example`](../.env.example) to `.env` and adjust.

## Next checklist before push

- [ ] `pnpm run build`
- [ ] `pnpm test`
- [ ] `docker compose up --build` (optional smoke)
- [ ] README curl examples still accurate

## Notes

- **Tests:** `pnpm test` uses Vitest; HTTP integration tests use an in-memory `TransferEventsRepository` (no Postgres required for CI).
- **Migrations:** `pnpm migration:run` (requires Postgres and `.env`).
