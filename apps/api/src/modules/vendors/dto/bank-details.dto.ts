import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class BankDetailsDto {
  @Transform(trim)
  @IsString()
  @Length(2, 100, { message: 'Enter the name of the bank' })
  bankName!: string;

  // Nigerian account numbers have 10 digits
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '') : value))
  @Matches(/^\d{10}$/, { message: 'The account number must have 10 digits' })
  bankAccountNo!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 200, { message: 'Enter the name on the account' })
  bankAccountName!: string;

  @IsString()
  @Length(1, 200, { message: 'Enter your password' })
  password!: string;
}
