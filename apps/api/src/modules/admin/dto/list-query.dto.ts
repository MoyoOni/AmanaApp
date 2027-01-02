import { OrderStatus, PaymentStatus, ProcurementCategory, QuoteStatus, RequestStatus, VendorStatus, VendorTier } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListQueryDto {
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;

  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

export class ListRequestsDto extends ListQueryDto {
  @IsEnum(RequestStatus)
  @IsOptional()
  status?: RequestStatus;

  @IsEnum(ProcurementCategory)
  @IsOptional()
  category?: ProcurementCategory;
}

export class ListQuotesDto extends ListQueryDto {
  @IsEnum(QuoteStatus)
  @IsOptional()
  status?: QuoteStatus;

  @IsString()
  @MaxLength(200)
  @IsOptional()
  vendor?: string;
}

export class ListVendorsDto extends ListQueryDto {
  @IsEnum(VendorStatus)
  @IsOptional()
  status?: VendorStatus;

  @IsEnum(VendorTier)
  @IsOptional()
  tier?: VendorTier;

  @IsEnum(ProcurementCategory)
  @IsOptional()
  category?: ProcurementCategory;
}

export class ListOrdersDto extends ListQueryDto {
  @IsEnum(OrderStatus)
  @IsOptional()
  status?: OrderStatus;

  @IsEnum(PaymentStatus)
  @IsOptional()
  paymentStatus?: PaymentStatus;

  // Implicit conversion would turn the text "false" into true
  @Transform(({ obj }: { obj: Record<string, unknown> }) => obj.unread === 'true' || obj.unread === true)
  @IsBoolean()
  @IsOptional()
  unread?: boolean;
}
