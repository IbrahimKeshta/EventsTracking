# Directory structure

Target layout for this NestJS service (aligned with the current codebase).

## Module flow

```mermaid
flowchart LR
  HttpClient[HTTP_client]
  HttpClient --> RequestIdMiddleware
  RequestIdMiddleware --> LoggingInterceptor
  LoggingInterceptor --> TransfersController
  LoggingInterceptor --> StationsController
  LoggingInterceptor --> HealthController
  TransfersController --> TransfersService
  StationsController --> StationsService
  TransfersService --> TransferEventsRepository
  StationsService --> TransferEventsRepository
  TransfersService --> CacheManager
  StationsService --> CacheManager
  TransferEventsRepository --> Postgres[(Postgres)]
  TransfersService --> LoggingService
  StationsService --> LoggingService
  HttpExceptionFilter --> I18nService
```

## Repository tree (text)

```text
EventsTracking/
  docs/
    PLAN.md
    CONTEXT.md
    DIRECTORY_STRUCTURE.md
  scripts/
    run.sh
  src/
    main.ts
    app.module.ts
    config/
      configuration.ts
    common/
      common.module.ts
      logging.service.ts
      request-id.middleware.ts
      filters/
        http-exception.filter.ts
      interceptors/
        logging.interceptor.ts
    database/
      data-source.ts
    persistence/
      persistence.module.ts
    migrations/
      1739500000000-CreateTransferEvents.ts
    transfers/
      transfer-event.entity.ts
      transfer-events.repository.ts
      typeorm-transfer-events.repository.ts
      transfers.module.ts
      transfers.controller.ts
      transfers.service.ts
      transfers.service.spec.ts
      dto/
        create-transfers.dto.ts
    stations/
      stations.module.ts
      stations.controller.ts
      stations.service.ts
    health/
      health.module.ts
      health.controller.ts
    i18n/
      ar/
        errors.json
      en/
        errors.json
      fr/
        errors.json
  test/
    vitest.setup.ts
    integration-app.module.ts
    integration-api.module.ts
    in-memory-transfer-events.repository.ts
    app.e2e-spec.ts
  docker-compose.yml
  Dockerfile
  Makefile
  vitest.config.ts
  package.json
  pnpm-lock.yaml
```

When you add files, update this diagram if the high-level layout changes.
