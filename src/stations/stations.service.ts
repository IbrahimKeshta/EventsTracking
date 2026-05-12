import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { TransferEventsRepository } from '../transfers/transfer-events.repository';

export type StationSummaryResponse = {
  station_id: string;
  total_approved_amount: number;
  events_count: number;
};

@Injectable()
export class StationsService {
  constructor(
    @Inject(TransferEventsRepository)
    private readonly events: TransferEventsRepository,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async getSummary(
    stationId: string,
    eventsCountScope: 'all' | 'approved',
  ): Promise<StationSummaryResponse> {
    const key = `summary:${stationId}:${eventsCountScope}`;
    const cached = await this.cacheGet<StationSummaryResponse>(key);
    if (cached) {
      return cached;
    }

    const row = await this.events.getStationSummary(
      stationId,
      eventsCountScope,
    );
    const body: StationSummaryResponse = {
      station_id: stationId,
      total_approved_amount: Number(row.totalApprovedAmount),
      events_count: row.eventsCount,
    };
    await this.cache.set(key, body, 0);
    return body;
  }

  private async cacheGet<T>(key: string): Promise<T | undefined> {
    return (await this.cache.get(key)) as T | undefined;
  }
}
