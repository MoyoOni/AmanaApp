import { Transform } from 'class-transformer';
import { IsInt, IsString, IsUUID, Length, Min } from 'class-validator';

export class RequestRefundDto {
  @IsUUID()
  paymentId!: string;

  // In whole naira
  @IsInt()
  @Min(1)
  amount!: number;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(5, 500, { message: 'Give the reason for this refund' })
  reason!: string;
}
