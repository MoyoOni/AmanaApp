import { IsEmail, IsString, MinLength, Matches, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SignupDto {
  @ApiProperty({ example: 'Ada Okafor' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ example: 'ada@example.ng' })
  @IsEmail()
  email: string;

  // Nigerian phone: +234XXXXXXXXXX or 0XXXXXXXXXX
  @ApiProperty({ example: '+2348012345678' })
  @IsString()
  @Matches(/^(\+234|0)[789][01]\d{8}$/, { message: 'phone must be a valid Nigerian number' })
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
