import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { StationsController } from '../src/stations/stations.controller';
import { StationsService } from '../src/stations/stations.service';
import { TransfersController } from '../src/transfers/transfers.controller';
import { TransfersService } from '../src/transfers/transfers.service';
import { TransferEventsRepository } from '../src/transfers/transfer-events.repository';
import { CommonModule } from '../src/common/common.module';
import { InMemoryTransferEventsRepository } from './in-memory-transfer-events.repository';

@Module({
  imports: [CacheModule.register({ isGlobal: true, ttl: 0 }), CommonModule],
  controllers: [TransfersController, StationsController],
  providers: [
    TransfersService,
    StationsService,
    {
      provide: TransferEventsRepository,
      useClass: InMemoryTransferEventsRepository,
    },
  ],
})
export class IntegrationApiModule {}
