import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { IntegrationAppModule } from './integration-app.module';

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */

describe('HTTP API (integration, in-memory)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [IntegrationAppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('POST /transfers fail-fast on invalid payload', async () => {
    await request(app.getHttpServer())
      .post('/transfers')
      .send({
        events: [
          {
            event_id: 'x',
            station_id: 'S',
            amount: -1,
            status: 'approved',
            created_at: 'not-a-date',
          },
        ],
      })
      .expect(400);
  });

  it('POST /transfers returns inserted and duplicates', async () => {
    const res = await request(app.getHttpServer())
      .post('/transfers')
      .send({
        events: [
          {
            event_id: 'e1',
            station_id: 'S1',
            amount: 10,
            status: 'approved',
            created_at: '2026-02-19T10:00:00.000Z',
          },
        ],
      })
      .expect(201);
    expect(res.body).toEqual({ inserted: 1, duplicates: 0 });
  });

  it('GET /stations/:id/summary aggregates approved amount', async () => {
    const res = await request(app.getHttpServer())
      .get('/stations/S1/summary')
      .expect(200);
    expect(res.body.station_id).toBe('S1');
    expect(res.body.total_approved_amount).toBe(10);
    expect(res.body.events_count).toBe(1);
  });

  it('duplicate event_id does not change totals', async () => {
    await request(app.getHttpServer())
      .post('/transfers')
      .send({
        events: [
          {
            event_id: 'e1',
            station_id: 'S1',
            amount: 99,
            status: 'approved',
            created_at: '2026-02-19T11:00:00.000Z',
          },
        ],
      })
      .expect(201)
      .expect({ inserted: 0, duplicates: 1 });

    const res = await request(app.getHttpServer())
      .get('/stations/S1/summary')
      .expect(200);
    expect(res.body.total_approved_amount).toBe(10);
    expect(res.body.events_count).toBe(1);
  });

  it('events_count_scope=approved', async () => {
    await request(app.getHttpServer())
      .post('/transfers')
      .send({
        events: [
          {
            event_id: 'e2',
            station_id: 'S1',
            amount: 5,
            status: 'pending',
            created_at: '2026-02-19T12:00:00.000Z',
          },
        ],
      })
      .expect(201);

    const all = await request(app.getHttpServer())
      .get('/stations/S1/summary')
      .expect(200);
    expect(all.body.events_count).toBe(2);

    const appr = await request(app.getHttpServer())
      .get('/stations/S1/summary')
      .query({ events_count_scope: 'approved' })
      .expect(200);
    expect(appr.body.events_count).toBe(1);
    expect(appr.body.total_approved_amount).toBe(10);
  });

  it('concurrent POST same event_id', async () => {
    const body = {
      events: [
        {
          event_id: 'conc',
          station_id: 'S9',
          amount: 1,
          status: 'approved',
          created_at: '2026-02-20T10:00:00.000Z',
        },
      ],
    };
    const [a, b] = await Promise.all([
      request(app.getHttpServer()).post('/transfers').send(body),
      request(app.getHttpServer()).post('/transfers').send(body),
    ]);
    const inserted =
      (a.status === 201 ? a.body.inserted : 0) +
      (b.status === 201 ? b.body.inserted : 0);
    const dups = (a.body?.duplicates ?? 0) + (b.body?.duplicates ?? 0);
    expect(inserted + dups).toBe(2);
    expect(inserted).toBeLessThanOrEqual(1);

    const sum = await request(app.getHttpServer())
      .get('/stations/S9/summary')
      .expect(200);
    expect(sum.body.total_approved_amount).toBe(1);
  });

  it('error response includes requestId header', async () => {
    const res = await request(app.getHttpServer())
      .post('/transfers')
      .send({ events: [] })
      .expect(400);
    expect(res.body.requestId).toBeDefined();
  });
});
