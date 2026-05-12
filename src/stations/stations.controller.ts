import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseEnumPipe,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { StationsService } from './stations.service';

enum EventsCountScope {
  all = 'all',
  approved = 'approved',
}

@ApiTags('stations')
@Controller('stations')
export class StationsController {
  constructor(private readonly stations: StationsService) {}

  @Get(':stationId/summary')
  @ApiOperation({ summary: 'Reconciliation summary for a station' })
  @ApiParam({ name: 'stationId' })
  @ApiQuery({
    name: 'events_count_scope',
    required: false,
    enum: EventsCountScope,
    description:
      'Whether events_count includes all stored rows or only approved',
  })
  async summary(
    @Param('stationId') stationId: string,
    @Query(
      'events_count_scope',
      new DefaultValuePipe(EventsCountScope.all),
      new ParseEnumPipe(EventsCountScope),
    )
    scope: EventsCountScope,
  ) {
    return this.stations.getSummary(stationId, scope);
  }
}
