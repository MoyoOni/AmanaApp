import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class ReleasePayoutDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(4, 100, { message: 'Enter the bank transfer reference' })
  reference!: string;
}
