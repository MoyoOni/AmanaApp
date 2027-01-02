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
  // In seconds, added when the token is signed
  iat?: number;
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
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { ...ACCOUNT_ACCESS_SELECT, sessionsEndedAt: true } });
    assertAccountAccess(user);
    if (user.sessionsEndedAt && (payload.iat ?? 0) * 1000 < user.sessionsEndedAt.getTime()) {
      throw new UnauthorizedException('Please sign in again');
    }

    // The role of today, not the one they had when they signed in
    return { id: payload.sub, email: payload.email, role: user.role };
  }
}
