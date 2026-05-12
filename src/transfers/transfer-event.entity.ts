import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('transfer_events')
export class TransferEvent {
  @PrimaryColumn({ name: 'event_id', type: 'varchar', length: 512 })
  eventId!: string;

  @Column({ name: 'station_id', type: 'varchar', length: 256 })
  stationId!: string;

  @Column({ name: 'amount', type: 'decimal', precision: 18, scale: 4 })
  amount!: string;

  @Column({ name: 'status', type: 'varchar', length: 64 })
  status!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
