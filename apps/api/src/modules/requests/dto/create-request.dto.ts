import { IsEnum, IsString, IsOptional, IsInt, IsUUID, Min, IsNotEmpty, MaxLength } from 'class-validator';
import { ProcurementCategory, RequestUrgency } from '@prisma/client';

export class CreateRequestDto {
  // Chosen by the sender, so that sending again after a lost reply does not create a second request
  @IsUUID()
  @IsOptional()
  id?: string;

  @IsEnum(ProcurementCategory)
  category: ProcurementCategory;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  subCategory?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  deliveryCity: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  deliveryLga: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  deliveryAddress: string;

  @IsEnum(RequestUrgency)
  @IsOptional()
  urgency?: RequestUrgency;

  @IsInt()
  @Min(0)
  @IsOptional()
  budgetMin?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  budgetMax?: number;

  @IsUUID()
  @IsOptional()
  bundleId?: string;
}
