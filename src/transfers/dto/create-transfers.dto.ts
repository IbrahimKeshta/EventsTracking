import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class TransferEventDto {
  @ApiProperty({ example: 'evt-1' })
  @IsString()
  @IsNotEmpty()
  event_id!: string;

  @ApiProperty({ example: 'S1' })
  @IsString()
  @IsNotEmpty()
  station_id!: string;

  @ApiProperty({ example: 100.5 })
  @IsNumber()
  @Min(0)
  amount!: number;

  @ApiProperty({ example: 'approved' })
  @IsString()
  @IsNotEmpty()
  status!: string;

  @ApiProperty({ example: '2026-02-19T10:00:00.000Z' })
  @IsISO8601({ strict: false })
  created_at!: string;
}

export class CreateTransfersDto {
  @ApiProperty({ type: [TransferEventDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TransferEventDto)
  events!: TransferEventDto[];
}
