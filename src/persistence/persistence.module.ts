import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransferEvent } from '../transfers/transfer-event.entity';
import { TransferEventsRepository } from '../transfers/transfer-events.repository';
import { TypeormTransferEventsRepository } from '../transfers/typeorm-transfer-events.repository';

@Module({
  imports: [TypeOrmModule.forFeature([TransferEvent])],
  providers: [
    {
      provide: TransferEventsRepository,
      useClass: TypeormTransferEventsRepository,
    },
  ],
  exports: [TransferEventsRepository, TypeOrmModule],
})
export class PersistenceModule {}
