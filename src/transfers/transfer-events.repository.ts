import { TransferEvent } from '../transfers/transfer-event.entity';

export type InsertBatchResult = {
  inserted: number;
  duplicates: number;
};

export abstract class TransferEventsRepository {
  abstract insertBatchIgnoreDuplicates(
    events: TransferEvent[],
  ): Promise<InsertBatchResult>;

  abstract getStationSummary(
    stationId: string,
    eventsCountScope: 'all' | 'approved',
  ): Promise<{
    totalApprovedAmount: string;
    eventsCount: number;
  }>;
}
