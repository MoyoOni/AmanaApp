import { ProcurementCategory, VendorCheckKind } from '@prisma/client';
import { PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsEmail, IsEnum, IsString, Length, Matches, MaxLength } from 'class-validator';

import { SignupDto } from '../../auth/dto/signup.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
// "RC 123-456" and "rc123456" are the same company
const compact = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : value);

class ContactPhone extends PickType(SignupDto, ['phone'] as const) {}

export class VendorApplicationDto extends ContactPhone {
  @Transform(trim)
  @IsString()
  @Length(2, 200, { message: 'Enter the registered name of the business' })
  legalName!: string;

  @Transform(compact)
  @Matches(/^(RC|BN|IT|LLP|LP)?\d{4,10}$/, { message: 'Enter the CAC number, such as RC123456' })
  cacNumber!: string;

  @Transform(compact)
  @Matches(/^\d{8,14}$/, { message: 'Enter the tax number (TIN), digits only' })
  tin!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 100, { message: 'Enter the name of the contact person' })
  contactName!: string;

  @Transform(trim)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(200)
  contactEmail!: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'Choose at least one category' })
  @ArrayUnique()
  @IsEnum(ProcurementCategory, { each: true })
  categories!: ProcurementCategory[];

  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map((item: unknown) => (typeof item === 'string' ? item.trim() : item)) : value,
  )
  @IsArray()
  @ArrayNotEmpty({ message: 'Enter at least one place you serve' })
  @ArrayMaxSize(40)
  @IsString({ each: true })
  @Length(2, 60, { each: true, message: 'Enter the places you serve, separated by commas' })
  regions!: string[];

  @Transform(trim)
  @IsString()
  @Length(10, 1000, { message: 'Give the names and phone numbers of two businesses we can call' })
  references!: string;
}

export class VendorChecksDto {
  @IsArray()
  @ArrayUnique()
  @IsEnum(VendorCheckKind, { each: true })
  checks!: VendorCheckKind[];
}

export class RequestInfoDto {
  // The applicant reads this
  @Transform(trim)
  @IsString()
  @Length(10, 1000, { message: 'Say what you need in 10 to 1,000 characters' })
  note!: string;
}
