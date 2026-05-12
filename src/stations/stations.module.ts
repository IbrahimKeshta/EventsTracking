import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module';
import { StationsController } from './stations.controller';
import { StationsService } from './stations.service';

@Module({
  imports: [PersistenceModule],
  controllers: [StationsController],
  providers: [StationsService],
})
export class StationsModule {}
