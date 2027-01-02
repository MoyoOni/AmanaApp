import { DisputeOutcome, DisputeSeverity, DisputeSide, DisputeStatus, DisputeType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Length, MaxLength, Min, ValidateIf } from 'class-validator';

import { ListQueryDto } from '../../admin/dto/list-query.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateDisputeDto {
  @IsUUID()
  orderId!: string;

  @IsEnum(DisputeType)
  type!: DisputeType;

  @Transform(trim)
  @IsString()
  @Length(10, 2000, { message: 'Describe the problem in 10 to 2,000 characters' })
  description!: string;
}

export class ListDisputesDto extends ListQueryDto {
  @IsEnum(DisputeStatus)
  @IsOptional()
  status?: DisputeStatus;

  @IsEnum(DisputeType)
  @IsOptional()
  type?: DisputeType;

  @IsEnum(DisputeSeverity)
  @IsOptional()
  severity?: DisputeSeverity;

  @IsUUID()
  @IsOptional()
  orderId?: string;
}

export class DisputeSeverityDto {
  @IsEnum(DisputeSeverity)
  severity!: DisputeSeverity;
}

export class DisputeReplyDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Write a message first' })
  @MaxLength(2000)
  body!: string;

  // Only for staff, who write to one side at a time
  @IsEnum(DisputeSide)
  @IsOptional()
  side?: DisputeSide;
}

export class SettleDisputeDto {
  @IsEnum(DisputeOutcome)
  outcome!: DisputeOutcome;

  // In whole naira
  @ValidateIf(({ outcome }: SettleDisputeDto) => outcome === DisputeOutcome.PARTIAL_REFUND)
  @IsInt({ message: 'Enter the refund in whole naira' })
  @Min(1)
  refundAmount?: number;

  // The buyer and the vendor both read this
  @Transform(trim)
  @IsString()
  @Length(10, 1000, { message: 'Explain the decision in 10 to 1,000 characters' })
  resolution!: string;
}
