import { OmitType, PartialType, PickType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { CreateRequestDto } from './create-request.dto';

// A draft can be incomplete, so its text may be empty. Everything is checked when it is submitted.
export class SaveDraftDto extends PartialType(
  PickType(CreateRequestDto, ['id', 'category', 'subCategory', 'urgency', 'budgetMin', 'budgetMax', 'bundleId']),
) {
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  deliveryCity?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  deliveryLga?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  deliveryAddress?: string;
}

// The bundle is set when the request is first saved
export class UpdateDraftDto extends OmitType(SaveDraftDto, ['id', 'bundleId']) {}
