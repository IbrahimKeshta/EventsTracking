# Station transfer events service (take-home)

> Canonical in-repo plan copy. Update when scope changes.

## 1. Requirements breakdown (from the PDF)

| Area | Requirement |
|------|-------------|
| **Domain** | `TransferEvent`: `event_id`, `station_id`, `amount`, `status`, `created_at`. Only `status === "approved"` contributes to **monetary** totals. |
| **Ingestion** | `POST /transfers` with body `{ "events": [...] }`. Idempotent on `event_id` (no overwrite if exists). Safe under concurrent overlapping `event_id`s (no double-insert). |
| **Response (ingest)** | `{ "inserted": number, "duplicates": number }` on success (matches PDF). No mixed success/failure body in this implementation. |
| **Validation** | **Fail-fast**: validate **every** event in the batch first; if **any** row fails (missing fields, bad `amount`, bad `created_at`, etc.), return **400** with a helpful error payload and **persist nothing** from that request. Required: `event_id`, `station_id`, `status`, `created_at`. `amount` non-negative number. `created_at` parseable ISO8601. Unknown `status` allowed; they do not add to approved **amount**. **Implementation:** **`class-validator`** + **`class-transformer`** on nested DTOs with Nest **`ValidationPipe`** (see §2). |
| **Tech (validation stack)** | `class-validator`, `class-transformer`, global `ValidationPipe` in `main.ts` (`whitelist`, `transform`; optionally `forbidNonWhitelisted`). Nested batch via `@ValidateNested({ each: true })` + `@Type(() => TransferEventDto)`. |
| **Tech (testing)** | **Vitest** (Vite-based runner): `vitest` + `vite`/`vite-node`, **`@swc-node` or `unplugin-swc`** (or Vitest’s native `pool: 'forks'` with `ts` transpile) so Nest/TypeORM/decorators work reliably. **`@nestjs/testing`** for module bootstrapping; **`supertest`** (or `light-my-request`) for HTTP-level tests. Scripts: **`pnpm test`** → `vitest run`, **`pnpm test:watch`**. CI/Docker: same single command as PDF contract. |
| **Summary** | `GET /stations/{station_id}/summary` → `{ station_id, total_approved_amount, events_count }`. `total_approved_amount` sums **approved only**. |
| **Summary semantics (your choices)** | Default: `events_count` = count of **all stored** events for that station. Query `events_count_scope=approved` so `events_count` reflects **approved-only** — documented in README and Swagger. |
| **Persistence** | Swappable store behind a **port/interface**; implementation uses **Postgres** via **TypeORM** (`@nestjs/typeorm`, `pg`): **entity** + **migrations** only (`synchronize: false` outside local dev if you allow it briefly — document). Unique constraint on `event_id` (design “as if persisted” per spec). |
| **Caching** | **In-memory** cache (e.g. Nest `CacheModule` with in-memory store, or a thin wrapper) for summary reads; must stay consistent with writes (invalidate or update keys on successful inserts per affected `station_id`). |
| **Observability (extra)** | **Logging service:** injectable wrapper (e.g. around Nest **`Logger`**) with consistent **context** (`requestId` / correlation id, module name). **Not noisy:** respect log level from env; avoid dumping full event payloads at `info` (PDF: basic logging). **Error handling:** global **`ExceptionFilter`** (catch `HttpException` + unknown errors) for **stable JSON error shape** (status, message/code, optional `requestId`); log stack traces only for **5xx**. Pair with a global **`Interceptor`** for **request lifecycle** logging (method, path, duration) and attaching correlation id to the request — errors still flow through the **filter** (Nest executes filters after thrown exceptions; interceptors handle success path and can use `catchError` from RxJS for logging failures without replacing the filter). Document the split in README. |
| **Concurrency proof** | README + tests: concurrent same `event_id` does not double-insert; summary totals stay consistent. |
| **Tests (minimum 6)** | Batch inserted/duplicates; duplicate does not change totals; out-of-order same totals; concurrent ingestion same IDs; summary per station; validation **fail-fast** (400, no partial writes; optionally assert error lists invalid index/field). **Recommended extra:** one e2e asserting **stable error JSON** from the global **exception filter** (and optional `requestId` header propagation). |
| **i18n (extra)** | User-facing **error** strings (validation 400, not-found / bad request helpers) come from translation files, not hard-coded English in controllers. Support **at least two locales** (e.g. `en` default + one other). Resolve language via standard **`Accept-Language`** (or `nestjs-i18n` header/query resolver — pick one, document in README). JSON bodies (`station_id`, field names) stay **locale-neutral**; only human-readable messages vary. |
| **Deliverables** | README (stack **including TypeORM, class-validator/class-transformer, Vitest**, **logging + error response conventions**, run local/Docker, tests, curl, design notes, **how to request a locale**), `Dockerfile` + `docker-compose.yml`, OpenAPI **or** Postman, **one command for tests** (`pnpm test` / `make test` → **Vitest**), `make run` / `./scripts/run.sh` equivalents, readable commits. |

### README — validation strategy vs production preference

- **Implemented (take-home):** **Fail-fast** batch validation — one invalid event rejects the entire batch with **400**; **no** events from that request are stored. Keeps the response contract exactly `{ inserted, duplicates }` and minimizes edge cases in tests.
- **Highlighted in README (not implemented):** Prefer **partial accept** in a **production** pipeline when the upstream feed is noisy: apply valid rows, return per-index errors for invalid rows, and define explicit retry/idempotency rules so good events are not “held back” by a single bad row in the same batch. Make clear this is a **documented evolution**, not current behavior.

---

## 2. Approach validation (aligned with your stack)

**Idempotency + concurrency (recommended): Postgres**

- Table `transfer_events` with `UNIQUE (event_id)`.
- Batch insert using a single transaction with `INSERT ... ON CONFLICT (event_id) DO NOTHING` (or equivalent) returning which rows inserted vs skipped.
- This satisfies concurrent POSTs with the same `event_id` without application-level double-insert and is easy to justify in README vs purely in-memory locks.

**Port / adapter (TypeORM)**

- **TypeORM** (`@nestjs/typeorm`, `pg`): `TypeOrmModule.forRootAsync` from env; prefer **`synchronize: false`** and ship **SQL migrations** (TypeORM migration files or `DataSource` CLI — document the exact command in README).
- **`TransferEvent` entity** mapped to `transfer_events`; unique on `event_id` (entity decorator and/or migration for source of truth).
- `PostgresTransferRepository` (name can stay) implements the port using `Repository<TransferEvent>` and/or `QueryBuilder` for **batch insert** with **`ON CONFLICT DO NOTHING`** if raw SQL is clearer than TypeORM’s upsert APIs — either is fine; document the choice.
- Keep a **narrow repository interface** (or abstract class) registered in DI and implemented by the TypeORM adapter so tests can swap in a fake/in-memory implementation (PDF “swappable store”).

**In-memory cache for summaries**

- Key examples: `summary:{station_id}` and optionally `summary:{station_id}:approved_count` if you cache both variants.
- On successful insert(s), invalidate cache keys for every **distinct** `station_id` touched in that batch (or bump a version per station). Avoid serving stale totals after writes.
- Tradeoff: under very high write rates, invalidation churn is higher; acceptable for take-home.

**Out-of-order / duplicates**

- DB is source of truth; totals and counts are derived from stored rows — order of arrival does not matter.

**Request validation (`class-validator`)**

- Use **`class-validator`** + **`class-transformer`** (Nest’s usual pair): register a global **`ValidationPipe`** in `main.ts` (`whitelist: true`, `transform: true`; optionally `forbidNonWhitelisted: true` if you want strict unknown-field rejection — document if enabled).
- DTOs: e.g. `CreateTransfersDto` with `@IsArray()`, `@ArrayMinSize(1)`, `@ValidateNested({ each: true })`, `@Type(() => TransferEventDto)`; `TransferEventDto` carries decorators for required strings, `@IsNumber()`, `@Min(0)` on `amount`, and **`@IsISO8601()`** or **`@IsDateString()`** on `created_at` (pick one and document strictness vs PDF “parseable ISO8601”).
- **Fail-fast:** the pipe runs before the handler; any validation failure yields **400** with Nest’s structured errors (later mapped to i18n in Phase 6).

**Logging and HTTP errors**

- **`LoggingService` (or `AppLogger`):** Nest **`Logger`** behind a small injectable service (or custom `LoggerService` implementation) so controllers/services **do not** call `console` or `new Logger()` ad hoc. Support **log level** via `LOG_LEVEL` env; default **`log`/`warn`/`error`** in prod-like Docker, **`debug`** optional locally.
- **Correlation id:** middleware or interceptor sets `x-request-id` (echo incoming header or generate UUID); include it in **log context** and in **error JSON** for supportability.
- **Global `ExceptionFilter`:** single place to map exceptions to HTTP responses — `HttpException` / `ValidationPipe` errors pass through with consistent body; unexpected errors → **500** + generic client message, **full detail only in server logs** (no stack in JSON for clients).
- **Global interceptor (HTTP):** e.g. **`LoggingInterceptor`** — log **start/end** (method, route, status, duration) at `debug` or `log`; optionally **`catchError`** from RxJS to log **4xx/5xx** with correlation id **without** swallowing the exception (rethrow after log). This complements the filter; the **filter** remains the source of truth for **response body** shape.
- **Tests:** at least one Vitest + **supertest** (or equivalent) check that a thrown domain error returns the **documented JSON shape** and that a **validation failure** still returns **400** after the filter is registered.

```mermaid
flowchart LR
  HttpIn[HTTP_request]
  HttpIn --> LoggingInterceptor
  LoggingInterceptor --> Controllers
  Controllers --> Services
  Services --> LoggingService
  Controllers -->|throws| ExceptionFilter
  LoggingInterceptor -->|catchError_log| LoggingService
```

**i18n**

- Use **`nestjs-i18n`** (or equivalent first-party pattern): translation JSON/YAML under e.g. `src/i18n/<locale>/errors.json`, register `I18nModule` in `AppModule`.
- Map validation failures and domain errors to **stable message keys** (e.g. `errors.validation.INVALID_ISO8601`); interpolate variables (field name, index) where needed.
- Add **one integration test** (Vitest) that sends the same invalid payload with two different `Accept-Language` values and asserts different message text (or key + message, depending on response shape — document it).

**Testing (Vitest)**

- Use **Vitest** as the primary runner (Vite ecosystem). Add **`vitest.config.ts`** (or `vitest.config.mts`) with `test.environment: 'node'`, appropriate **`include`** globs (`**/*.spec.ts`, `**/*.e2e-spec.ts`), and **`globals`** only if the team prefers `describe/it` without imports (optional).
- **TypeScript + decorators:** prefer **`@swc/core`** + **`unplugin-swc`** in Vitest, or **`vite-plugin-node`** / **`@swc-node/register`** — pick one stack, document it in README; goal is reliable reflection for Nest DI and TypeORM entities in tests.
- **Integration tests** against real Postgres: reuse **docker-compose** test DB or **Testcontainers** (optional); run migrations before suite or use a **template DB** strategy — document teardown to keep tests deterministic.
- **Concurrency tests** (same `event_id`): Vitest `describe.concurrent` only if isolation is understood; otherwise sequential + explicit `Promise.all` from multiple clients is fine.

**NestJS structure (concise)**

- `AppModule`: config, **`TypeOrmModule.forRootAsync`**, **I18nModule** (global or imported once), register **`APP_FILTER`** (global exception filter) and **`APP_INTERCEPTOR`** (logging / error-enrichment interceptor) and/or correlation middleware.
- `CommonModule` (or `CoreModule`): **`LoggingService`**, shared **filters** and **interceptors** exported or registered globally.
- `TransfersModule`: `TypeOrmModule.forFeature([TransferEvent])` where needed, `POST /transfers`, **DTOs validated by `class-validator`** via `ValidationPipe`, service: after successful validation, transactional upsert; inject **`LoggingService`** for high-value operational logs (e.g. batch size, inserted/duplicates counts at `log` level); exceptions/filters return **translated** messages (Phase 6).
- `StationsModule`: `GET /stations/:stationId/summary`, query param for count mode, cache-aside; not-found / bad input uses i18n where applicable.
- `HealthModule` (optional): liveness for Docker.

```mermaid
flowchart LR
  Client --> TransfersController
  Client --> StationsController
  TransfersController --> TransferService
  StationsController --> StationSummaryService
  TransferService --> TransferRepository
  StationSummaryService --> TransferRepository
  StationSummaryService --> SummaryCache
  TransferService --> SummaryCache
```

---

## 3. Phased delivery (skeleton → modules, test, push each phase)

Work in this repo under [`/home/keshta/Desktop/EventsTracking`](/home/keshta/Desktop/EventsTracking). After each phase: run tests locally, commit with a clear message, **push** to GitHub. (Phases 0–6 are implemented in the tree; keep this table when extending scope.)

| Phase | Goal | Push checkpoint |
|-------|------|-----------------|
| **0** | `pnpm` + Nest skeleton, **Vitest** (`vitest.config`, SWC/tsconfig path aliases), ESLint/Prettier, env, `.gitignore`; **`CommonModule`**: **`LoggingService`**, global **`ExceptionFilter`**, global **`LoggingInterceptor`**, correlation id; minimal smoke test proving `pnpm test` works | Initial commit |
| **1** | Docker: `Dockerfile`, `docker-compose.yml` (app + Postgres), healthcheck, README “Docker up” + `docker compose run --rm app test` (**Vitest** inside container) | “Dockerized” |
| **2** | **TypeORM** + `pg`: `TransferEvent` entity, **migrations** creating `transfer_events` + `UNIQUE(event_id)`; `TypeOrmModule.forFeature`; repository port + TypeORM-backed implementation | “Persistence” |
| **3** | `POST /transfers`: **class-validator** DTOs (nested `events`), **fail-fast** via `ValidationPipe`, transactional batch upsert (`ON CONFLICT DO NOTHING`), unit/integration tests (batch counts, validation 400 + no writes, concurrency) | “Ingest API” |
| **4** | `GET /stations/:id/summary`: approved sum, `events_count` default all + query flag for approved-only count; in-memory cache + invalidation on writes; tests (summary, duplicate/out-of-order via DB) | “Summary + cache” |
| **5** | OpenAPI (e.g. `@nestjs/swagger` served at `/api` or static `openapi.yaml`) or Postman export; README: idempotency/concurrency/**fail-fast vs partial accept (prod preference)** / tradeoffs, curl examples, `make run` / `make test` | “Docs + polish” |
| **6** | **i18n**: `nestjs-i18n`, `en` plus additional locales (e.g. `fr`, `ar`), wire validation and HTTP errors to keys, document language selection in README, test locale switching on at least one error path | “i18n” |

---

## 4. Files to add early (reference)

- [`vitest.config.ts`](vitest.config.ts) (or `.mts`) — Vitest + Node env + SWC/transpile settings for Nest.
- [`docker-compose.yml`](docker-compose.yml) — `app` + `postgres`, volume for DB, depends_on with health.
- [`Dockerfile`](Dockerfile) — multi-stage: build with pnpm, run node dist.
- [`Makefile`](Makefile) or [`scripts/run.sh`](scripts/run.sh) — thin wrappers matching PDF contract.
- [`README.md`](README.md) — all required sections including **TypeORM migrations** command, **Vitest** (`pnpm test`), **fail-fast validation**, **production note favoring partial accept** for robust tracking, **summary count flag** behavior, **how clients select locale** (`Accept-Language` or documented alternative), and **logging levels + error JSON shape** (correlation id).
- [`src/common/`](/home/keshta/Desktop/EventsTracking/src/common/) (or `src/core/`) — `logging.service.ts`, `http-exception.filter.ts`, `logging.interceptor.ts`, optional `request-id.middleware.ts`.
- [`src/i18n/`](src/i18n/) (or equivalent) — per-locale translation files for error strings.

---

## 5. Risks / clarifications

- **Fail-fast UX**: Callers must retry with a corrected batch (or split batches client-side); document that tradeoff next to the partial-accept production note.
- **Query flag naming**: Use one clear name in OpenAPI (e.g. `events_count_scope=all|approved`).
- **i18n scope creep**: Keep translations to **errors and operator-facing strings** only; do not internationalize domain enums (`status` values) or stored data.
- **TypeORM migration / driver drift**: Pin TypeORM + `pg` versions; run migrations in Docker entrypoint or a documented `compose run` step so CI and local match.
- **Logging noise / PII**: Do not log full transfer batches or secrets at default level; prefer counts and ids at `log`, details at `debug` behind env.
- **Vitest + Nest/TypeORM**: If decorators/metadata fail in tests, fix SWC/`emitDecoratorMetadata` parity or use `tsconfig` paths consistently; document known pitfalls in README.
