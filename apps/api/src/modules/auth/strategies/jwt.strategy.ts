import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../../db/prisma.service';
import { ACCOUNT_ACCESS_SELECT, assertAccountAccess } from '../account-access';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (!payload.sub || !payload.role) throw new UnauthorizedException();

    // Checked on every request, so that access ends at once instead of when the token expires
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: ACCOUNT_ACCESS_SELECT });
    assertAccountAccess(user);

    return { id: payload.sub, email: payload.email, role: payload.role };
  }
}
