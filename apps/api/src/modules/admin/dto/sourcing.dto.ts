import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsDate, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

// BRD 4.1: the buyer sees 1 to 3 quotes
const MAX_SHARED_QUOTES = 3;

export class InviteVendorsDto {
  @IsUUID(undefined, { each: true })
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsArray()
  vendorIds: string[];

  @Type(() => Date)
  @IsDate()
  deadline: Date;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  notes?: string;
}

export class ShareQuotesDto {
  @IsUUID(undefined, { each: true })
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(MAX_SHARED_QUOTES, { message: `A buyer can see at most ${MAX_SHARED_QUOTES} quotes` })
  @IsArray()
  quoteIds: string[];

  @IsUUID()
  @IsOptional()
  recommendedId?: string;
}

export class QuoteNotesDto {
  @IsString()
  @MaxLength(2000)
  adminNotes: string;
}
