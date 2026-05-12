import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { LoggingService } from '../common/logging.service';
import {
  CreateTransfersDto,
  TransferEventDto,
} from './dto/create-transfers.dto';
import { TransferEvent } from './transfer-event.entity';
import { TransferEventsRepository } from './transfer-events.repository';

@Injectable()
export class TransfersService {
  constructor(
    @Inject(TransferEventsRepository)
    private readonly events: TransferEventsRepository,
    private readonly logging: LoggingService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async ingest(dto: CreateTransfersDto) {
    const entities = dto.events.map((e) => this.toEntity(e));
    const result = await this.events.insertBatchIgnoreDuplicates(entities);
    const stationIds = [...new Set(entities.map((x) => x.stationId))];
    await Promise.all(stationIds.map((id) => this.invalidateSummaryCache(id)));
    this.logging.logWithContext('log', 'transfers_ingested', {
      inserted: result.inserted,
      duplicates: result.duplicates,
      stationCount: stationIds.length,
    });
    return result;
  }

  private toEntity(e: TransferEventDto): TransferEvent {
    const row = new TransferEvent();
    row.eventId = e.event_id;
    row.stationId = e.station_id;
    row.amount = String(e.amount);
    row.status = e.status;
    row.createdAt = new Date(e.created_at);
    return row;
  }

  private async invalidateSummaryCache(stationId: string) {
    await this.cacheDel(`summary:${stationId}:all`);
    await this.cacheDel(`summary:${stationId}:approved`);
  }

  private async cacheDel(key: string) {
    const c = this.cache as Cache & { del?: (k: string) => Promise<void> };
    if (typeof c.del === 'function') {
      await c.del(key);
    } else {
      await (c as unknown as { delete: (k: string) => Promise<void> }).delete(
        key,
      );
    }
  }
}
