import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyMfaSetupDto {
  @ApiProperty({ description: '6-digit code from authenticator app to confirm setup' })
  @IsString()
  @Length(6, 6)
  code: string;
}

export class InitiateMfaSetupLoginDto {
  @ApiProperty({ description: 'Temporary setup token from login response' })
  @IsString()
  mfaToken: string;
}

export class VerifyMfaLoginDto {
  @ApiProperty({ description: '6-digit TOTP code' })
  @IsString()
  @Length(6, 6)
  code: string;

  @ApiProperty({ description: 'Temporary pre-MFA token from login response' })
  @IsString()
  mfaToken: string;
}
