import { ShipmentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

class CarrierDto {
  @IsString()
  @IsOptional()
  @MaxLength(200)
  carrierName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  carrierPhone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  trackingRef?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  eta?: Date;
}

export class CreateShipmentDto extends CarrierDto {
  @IsUUID()
  orderId: string;

  @IsUUID()
  vendorId: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  pickupAddress?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  deliveryAddress: string;
}

export class UpdateShipmentDto extends CarrierDto {
  @IsEnum(ShipmentStatus)
  @IsOptional()
  status?: ShipmentStatus;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  @MaxLength(500)
  deliveryAddress?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  verifiedAt?: Date;

  @IsString()
  @IsOptional()
  verifiedBy?: string;
}
