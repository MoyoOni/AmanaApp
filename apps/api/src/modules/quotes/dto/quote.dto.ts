import { Type } from 'class-transformer';
import {
  ArrayNotEmpty, IsArray, IsBoolean, IsDate, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, MaxLength, ValidateNested,
} from 'class-validator';

class QuoteLineItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsNumber()
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  unit: string;

  @IsInt()
  unitPrice: number;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  notes?: string;
}

// There is no total: the server works it out from the items
export class CreateQuoteDto {
  @IsUUID()
  requestId: string;

  @Type(() => Date)
  @IsDate()
  validUntil: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  deliveryWindowStart?: Date | null;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  deliveryWindowEnd?: Date | null;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  paymentTerms?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => QuoteLineItemDto)
  lineItems: QuoteLineItemDto[];

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  buyerNotes?: string;

  @IsBoolean()
  @IsOptional()
  isDraft?: boolean;
}

// A delivery date can be cleared by sending null
export class UpdateQuoteDto {
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  validUntil?: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  deliveryWindowStart?: Date | null;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  deliveryWindowEnd?: Date | null;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  paymentTerms?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => QuoteLineItemDto)
  @IsOptional()
  lineItems?: QuoteLineItemDto[];

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  buyerNotes?: string;
}
