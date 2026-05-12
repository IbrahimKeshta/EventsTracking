import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Test } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LoggingService } from '../common/logging.service';
import { TransferEventsRepository } from './transfer-events.repository';
import { TransfersService } from './transfers.service';

describe('TransfersService', () => {
  let service: TransfersService;
  const insertBatchIgnoreDuplicates = vi.fn();
  const cacheDel = vi.fn();
  const cache = {
    del: cacheDel,
    get: vi.fn(),
    set: vi.fn(),
  };

  beforeEach(async () => {
    insertBatchIgnoreDuplicates.mockReset();
    cacheDel.mockReset();
    const moduleRef = await Test.createTestingModule({
      providers: [
        TransfersService,
        {
          provide: TransferEventsRepository,
          useValue: { insertBatchIgnoreDuplicates },
        },
        { provide: CACHE_MANAGER, useValue: cache },
        {
          provide: LoggingService,
          useValue: {
            logWithContext: vi.fn(),
            log: vi.fn(),
            error: vi.fn(),
            warn: vi.fn(),
          },
        },
      ],
    }).compile();
    service = moduleRef.get(TransfersService);
  });

  it('returns inserted and duplicates from repository', async () => {
    insertBatchIgnoreDuplicates.mockResolvedValue({
      inserted: 2,
      duplicates: 1,
    });
    const res = await service.ingest({
      events: [
        {
          event_id: 'a',
          station_id: 'S1',
          amount: 1,
          status: 'approved',
          created_at: '2026-01-01T00:00:00.000Z',
        },
        {
          event_id: 'b',
          station_id: 'S2',
          amount: 2,
          status: 'pending',
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    expect(res).toEqual({ inserted: 2, duplicates: 1 });
  });

  it('invalidates summary cache for distinct stations', async () => {
    insertBatchIgnoreDuplicates.mockResolvedValue({
      inserted: 1,
      duplicates: 0,
    });
    await service.ingest({
      events: [
        {
          event_id: 'x',
          station_id: 'S1',
          amount: 0,
          status: 'approved',
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    expect(cacheDel).toHaveBeenCalledWith('summary:S1:all');
    expect(cacheDel).toHaveBeenCalledWith('summary:S1:approved');
  });
});
