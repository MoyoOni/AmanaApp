import { OmitType } from '@nestjs/swagger';
import { RequestUrgency } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty, IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateNested,
} from 'class-validator';

import { CreateRequestDto } from '../../requests/dto/create-request.dto';

export class RegisterAgentDto {
  @IsUUID()
  userId: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  dailyCashLimitNgn?: number;
}

export class UpdateCashLimitDto {
  @IsInt()
  @Min(0)
  limit: number;
}

// A request written down by an agent, sent once they are back online
class OfflineRequestBody extends OmitType(CreateRequestDto, ['urgency']) {
  @IsUUID()
  buyerId: string;

  // Chosen by the agent's device, to match each result to its request
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  localId: string;

  @IsEnum(RequestUrgency)
  urgency: RequestUrgency;
}

export class SyncRequestsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OfflineRequestBody)
  requests: OfflineRequestBody[];
}
