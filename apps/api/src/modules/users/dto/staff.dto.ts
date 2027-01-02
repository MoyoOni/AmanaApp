import { PickType } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsString, Length } from 'class-validator';

import { SignupDto } from '../../auth/dto/signup.dto';

export const STAFF_ROLES: UserRole[] = [UserRole.ADMIN, UserRole.FINANCE];

export class InviteStaffDto extends PickType(SignupDto, ['name', 'email', 'phone'] as const) {
  @IsIn(STAFF_ROLES, { message: 'Choose Admin or Finance' })
  role!: UserRole;
}

export class ResetAuthenticatorDto {
  // How the Admin made sure who is asking
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(10, 500, { message: 'Say how you checked who this is, in 10 to 500 characters' })
  reason!: string;
}
