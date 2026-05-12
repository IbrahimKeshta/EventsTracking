import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransferEvent } from './transfer-event.entity';
import {
  InsertBatchResult,
  TransferEventsRepository,
} from './transfer-events.repository';

@Injectable()
export class TypeormTransferEventsRepository extends TransferEventsRepository {
  constructor(
    @InjectRepository(TransferEvent)
    private readonly repo: Repository<TransferEvent>,
  ) {
    super();
  }

  async insertBatchIgnoreDuplicates(
    events: TransferEvent[],
  ): Promise<InsertBatchResult> {
    if (events.length === 0) {
      return { inserted: 0, duplicates: 0 };
    }

    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .into(TransferEvent)
      .values(events)
      .orIgnore()
      .returning('event_id')
      .execute();

    const raw = result.raw as { event_id?: string }[] | undefined;
    const inserted = Array.isArray(raw) ? raw.length : 0;
    return { inserted, duplicates: events.length - inserted };
  }

  async getStationSummary(
    stationId: string,
    eventsCountScope: 'all' | 'approved',
  ): Promise<{ totalApprovedAmount: string; eventsCount: number }> {
    const totalRow = await this.repo
      .createQueryBuilder('e')
      .select(
        `COALESCE(SUM(CASE WHEN e.status = :approved THEN CAST(e.amount AS DECIMAL) ELSE 0 END), 0)`,
        'total',
      )
      .where('e.stationId = :stationId', { stationId, approved: 'approved' })
      .getRawOne<{ total: string }>();

    let eventsCount: number;
    if (eventsCountScope === 'approved') {
      const row = await this.repo
        .createQueryBuilder('e')
        .select('COUNT(*)', 'cnt')
        .where('e.stationId = :stationId', { stationId })
        .andWhere('e.status = :approved', { approved: 'approved' })
        .getRawOne<{ cnt: string }>();
      eventsCount = Number(row?.cnt ?? 0);
    } else {
      const row = await this.repo
        .createQueryBuilder('e')
        .select('COUNT(*)', 'cnt')
        .where('e.stationId = :stationId', { stationId })
        .getRawOne<{ cnt: string }>();
      eventsCount = Number(row?.cnt ?? 0);
    }

    return {
      totalApprovedAmount: String(totalRow?.total ?? '0'),
      eventsCount,
    };
  }
}
