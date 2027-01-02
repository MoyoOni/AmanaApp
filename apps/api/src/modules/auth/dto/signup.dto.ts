import { IsEmail, IsString, MinLength, Matches, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

// 0801 234 5678, 234-801-234-5678 and +2348012345678 are all saved as +2348012345678
function normalisePhone({ value }: { value: unknown }) {
  if (typeof value !== 'string') return value;
  return value.replace(/[\s().-]/g, '').replace(/^(?:\+?234|0)0?/, '+234');
}

export class SignupDto {
  @ApiProperty({ example: 'Ada Okafor' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ example: 'ada@example.ng' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '+2348012345678' })
  @Transform(normalisePhone)
  @IsString()
  @Matches(/^\+234[789][01]\d{8}$/, { message: 'Enter a Nigerian mobile number, such as 0801 234 5678' })
  phone: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ required: false, description: 'Referral / agent code' })
  @IsString()
  @IsOptional()
  referralCode?: string;
}
