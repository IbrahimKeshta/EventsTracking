import { Injectable } from '@nestjs/common';
import { TransferEvent } from '../src/transfers/transfer-event.entity';
import {
  InsertBatchResult,
  TransferEventsRepository,
} from '../src/transfers/transfer-events.repository';

@Injectable()
export class InMemoryTransferEventsRepository extends TransferEventsRepository {
  private readonly rows = new Map<string, TransferEvent>();
  private queue: Promise<unknown> = Promise.resolve();

  private serialize<T>(fn: () => T): Promise<T> {
    const next = this.queue.then(() => fn());
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async insertBatchIgnoreDuplicates(
    events: TransferEvent[],
  ): Promise<InsertBatchResult> {
    return this.serialize(() => {
      let inserted = 0;
      for (const e of events) {
        if (!this.rows.has(e.eventId)) {
          this.rows.set(e.eventId, { ...e });
          inserted++;
        }
      }
      return { inserted, duplicates: events.length - inserted };
    });
  }

  getStationSummary(
    stationId: string,
    eventsCountScope: 'all' | 'approved',
  ): Promise<{ totalApprovedAmount: string; eventsCount: number }> {
    const list = [...this.rows.values()].filter(
      (r) => r.stationId === stationId,
    );
    const approvedRows = list.filter((r) => r.status === 'approved');
    const total = approvedRows.reduce((s, r) => s + parseFloat(r.amount), 0);
    const eventsCount =
      eventsCountScope === 'approved' ? approvedRows.length : list.length;
    return Promise.resolve({ totalApprovedAmount: String(total), eventsCount });
  }
}
