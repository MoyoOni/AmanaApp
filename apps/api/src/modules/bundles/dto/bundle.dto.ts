import { PartialType } from '@nestjs/swagger';
// Not the enum from @amana/core: the Swagger build plugin would load it from a path that does not exist in dist
import { BundleAddOn, ProcurementCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayUnique, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested,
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

  @IsEnum(BundleAddOn, { each: true })
  @ArrayUnique()
  @IsArray()
  @IsOptional()
  addOns?: BundleAddOn[];

  @IsString()
  @MaxLength(100)
  @IsOptional()
  capacity?: string;

  @IsString()
  @MaxLength(100)
  @IsOptional()
  deliveryTime?: string;

  @IsString()
  @MaxLength(1000)
  @IsOptional()
  notIncluded?: string;
}

export class UpdateBundleDto extends PartialType(CreateBundleDto) {
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
