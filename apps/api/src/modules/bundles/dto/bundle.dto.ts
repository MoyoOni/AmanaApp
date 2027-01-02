import { PartialType } from '@nestjs/swagger';
// Not the enum from @amana/core: the Swagger build plugin would load it from a path that does not exist in dist
import { ProcurementCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min, ValidateNested,
} from 'class-validator';

class BundleComponentDto {
  @IsString()
  id: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  description: string;

  @IsNumber()
  @Min(0)
  quantity: number;

  @IsString()
  unit: string;

  @IsNumber()
  @Min(0)
  minUnitPrice: number;

  @IsNumber()
  @Min(0)
  maxUnitPrice: number;

  @IsString()
  category: string;
}

export class CreateBundleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEnum(ProcurementCategory)
  category: ProcurementCategory;

  @IsString()
  @IsNotEmpty()
  tier: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BundleComponentDto)
  components: BundleComponentDto[];

  @IsInt()
  @Min(0)
  @IsOptional()
  priceMinNgn?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  priceMaxNgn?: number;
}

export class UpdateBundleDto extends PartialType(CreateBundleDto) {
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
