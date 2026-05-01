import { IsEmail, IsString, IsOptional, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'ada@example.ng' })
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  password: string;

  @ApiProperty({ required: false, description: '6-digit TOTP code (required when MFA is enabled)' })
  @IsString()
  @IsOptional()
  @Length(6, 6)
  mfaCode?: string;
}
