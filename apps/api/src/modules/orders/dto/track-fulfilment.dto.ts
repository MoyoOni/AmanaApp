import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class TrackFulfilmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  stage: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  status: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  notes?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  completedAt?: Date;
}
