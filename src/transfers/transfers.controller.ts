import { Body, Controller, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateTransfersDto } from './dto/create-transfers.dto';
import { TransfersService } from './transfers.service';

@ApiTags('transfers')
@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfers: TransfersService) {}

  @Post()
  @ApiOperation({
    summary:
      'Ingest transfer events (fail-fast validation, idempotent by event_id)',
  })
  @ApiBody({ type: CreateTransfersDto })
  @ApiResponse({ status: 201, description: 'Inserted and duplicate counts' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async create(@Body() body: CreateTransfersDto) {
    return this.transfers.ingest(body);
  }
}
