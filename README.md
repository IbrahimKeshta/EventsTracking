# EventsTracking — Station transfer events API

Take-home service: idempotent ingestion of station transfer events (`POST /transfers`) and per-station reconciliation (`GET /stations/:stationId/summary`).

**Design plan:** [docs/PLAN.md](docs/PLAN.md) · **Working notes:** [docs/CONTEXT.md](docs/CONTEXT.md) · **Layout:** [docs/DIRECTORY_STRUCTURE.md](docs/DIRECTORY_STRUCTURE.md)

## Tech stack

- **Runtime:** Node 22+, **NestJS** 11, **pnpm**
- **Persistence:** **Postgres** + **TypeORM** (migrations, `synchronize: false`)
- **Validation:** **class-validator** / **class-transformer**, global `ValidationPipe` (fail-fast batches)
- **Tests:** **Vitest** (Vite-powered), **supertest** for HTTP integration
- **Caching:** **@nestjs/cache-manager** in-memory store for summary reads (invalidated on ingest)
- **i18n:** **nestjs-i18n** (`en`, `fr`), `Accept-Language` resolver
- **API docs:** **Swagger** UI at `/api`
- **Observability:** injectable **LoggingService**, global **exception filter**, **logging interceptor**, `x-request-id` middleware

## Requirements (local)

- Node 22+ and pnpm (`corepack enable`)
- Postgres 16+ (local or Docker) for running the app against a real database

## Configure

```bash
cp .env.example .env
# edit DB_* and PORT as needed
```

## Run locally

```bash
pnpm install
# ensure Postgres is up and DB exists
pnpm migration:run
pnpm start:dev
```

Or use Make / script:

```bash
make run
# equivalent:
./scripts/run.sh
```

- **HTTP:** http://localhost:3000  
- **Swagger:** http://localhost:3000/api  
- **Health:** `GET /health`

## Run tests

```bash
pnpm test
# or
make test
```

Integration tests use an **in-memory** `TransferEventsRepository` (no Postgres). For DB-backed checks, run the app with Docker and exercise endpoints manually or extend tests.

## Docker

```bash
docker compose up --build
```

Runs migrations then the API (`Dockerfile` `CMD`). Postgres is exposed on `5432`.

Run tests inside the image (overrides the default `CMD`):

```bash
docker compose run --rm app pnpm test
# or
make docker-test
```

## Migrations

```bash
pnpm migration:run
pnpm migration:revert
```

Uses [src/database/data-source.ts](src/database/data-source.ts) (TypeORM CLI).

## API examples (curl)

**Ingest (fail-fast — entire batch rejected if any row is invalid):**

```bash
curl -s -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -d '{"events":[{"event_id":"evt-1","station_id":"S1","amount":100.5,"status":"approved","created_at":"2026-02-19T10:00:00.000Z"}]}'
```

**Summary (all stored events vs approved-only count):**

```bash
curl -s 'http://localhost:3000/stations/S1/summary'
curl -s 'http://localhost:3000/stations/S1/summary?events_count_scope=approved'
```

**Locale (500 messages via i18n):**

```bash
curl -s -H 'Accept-Language: fr' http://localhost:3000/health
```

## Design notes

### Idempotency

- `event_id` is globally unique.
- Postgres `PRIMARY KEY` on `event_id` plus `INSERT ... ON CONFLICT DO NOTHING` (see `TypeormTransferEventsRepository`) ensures duplicates are not stored and concurrent overlapping batches do not double-insert.

### Concurrency

- The database unique constraint is the source of truth under concurrent `POST /transfers` calls.
- Automated tests cover concurrent duplicate ingestion (in-memory repository serializes writes for deterministic assertions).

### Validation strategy

- **Implemented:** **fail-fast** — one invalid row in `events[]` yields **400** and **no** rows from that request are persisted; response stays `{ inserted, duplicates }` on success.
- **Production preference (not implemented):** **partial accept** — persist valid rows, return per-index errors for invalid rows, and document retry/idempotency so good rows are not blocked by a single bad row in the same batch. See [docs/PLAN.md](docs/PLAN.md).

### Summary `events_count`

- Default `events_count` counts **all stored** events for the station.
- `?events_count_scope=approved` counts only rows with `status === "approved"` (totals still sum approved amounts only).

### Caching

- In-memory cache keys: `summary:{stationId}:all|approved`.
- **Not** used to dedupe ingest: deduplication remains on Postgres. Cache is for read latency on summaries and is invalidated after successful ingests for affected `station_id`s.

### Logging

- `LOG_LEVEL=log` by default; set `LOG_LEVEL=debug` for verbose interceptor logs.
- Avoid logging full payloads at `info` in production-like environments.

## OpenAPI

Interactive Swagger: **GET `/api`**. Export raw OpenAPI JSON from the running app if you need a static file (e.g. `/api-json` depending on Nest Swagger version — use the UI “Explore” link).

## License

Private / UNLICENSED (default Nest template).
