import {
  Injectable,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { generateSecret, generateURI, verify as otpVerify } from 'otplib';
import { toDataURL } from 'qrcode';
import { v4 as uuidv4 } from 'uuid';

import { webAppUrl } from '../../common/web-app-url';
import { PrismaService } from '../../db/prisma.service';
import { RedisService } from '../../db/redis.service';
import { ACCOUNT_ACCESS_SELECT, assertAccountAccess } from './account-access';
import { MessageSender } from '../notifications/message-sender.service';
import type { JwtPayload, AuthUser } from './strategies/jwt.strategy';
import type { SignupDto } from './dto/signup.dto';
import type { LoginDto } from './dto/login.dto';

const BCRYPT_ROUNDS = 10;
const RESET_TOKEN_TTL_SECONDS = 30 * 60; // 30 minutes
const RESET_EMAIL_PAUSE_SECONDS = 60;
const INVITATION_TTL_SECONDS = 3 * 24 * 60 * 60; // 3 days
const MFA_PENDING_TTL_SECONDS = 5 * 60; // 5 minutes
export const NO_EMAIL_SERVICE = 'The email service is not set up yet, so nobody can be invited';
const isMfaMandatory = (role: UserRole) => role === UserRole.ADMIN || role === UserRole.FINANCE;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly sender: MessageSender,
  ) {}

  // ─── Signup ───────────────────────────────────────────────────────────────

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { phone: dto.phone }] },
    });
    if (existing) {
      throw new ConflictException(
        existing.email === dto.email ? 'Email already in use' : 'Phone number already in use',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: { name: dto.name, email: dto.email, phone: dto.phone, passwordHash, role: UserRole.BUYER },
      select: { id: true, name: true, email: true, phone: true, role: true, mfaEnabled: true, createdAt: true },
    });

    this.logger.log(`New buyer registered: ${user.id}`);
    return this.issueTokenPair(user);
  }

  // ─── Login ────────────────────────────────────────────────────────────────

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      omit: { passwordHash: false, mfaSecret: false },
      include: { vendorProfile: ACCOUNT_ACCESS_SELECT.vendorProfile },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');

    const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatch) throw new UnauthorizedException('Invalid credentials');
    assertAccountAccess(user);

    // E30: MFA enforcement for Admin and Finance roles
    const requiresMfaForRole = isMfaMandatory(user.role);
    const hasMfaEnabled = user.mfaEnabled && user.mfaSecret;
    
    if (requiresMfaForRole && !hasMfaEnabled) {
      // Setup needs a login and login needs MFA, so hand out a token that can only be used for setup
      const mfaToken = uuidv4();
      await this.redis.setex(`mfa:setup-login:${mfaToken}`, MFA_PENDING_TTL_SECONDS, user.id);
      return { requiresMfaSetup: true, mfaToken };
    }

    // E31: Audit log for login attempt
    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'LOGIN_ATTEMPT',
        resource: 'USER',
        resourceId: user.id,
        metadata: {
          success: true,
          userAgent: userAgent || 'Unknown',
          ipAddress: ipAddress || 'Unknown',
          role: user.role,
        },
      },
    });

    // Existing MFA logic
    if (user.mfaEnabled) {
      if (!dto.mfaCode) {
        // Issue a short-lived pre-MFA token so the client can complete MFA separately
        const mfaToken = uuidv4();
        await this.redis.setex(`mfa:pending:${mfaToken}`, MFA_PENDING_TTL_SECONDS, user.id);
        return { requiresMfa: true, mfaToken };
      }

      if (!user.mfaSecret) throw new UnauthorizedException('MFA not configured');
      const valid = await this.isValidMfaCode(dto.mfaCode, user.mfaSecret);
      if (!valid) {
        // E31: Audit log for failed MFA attempt
        await this.prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'MFA_FAILED',
            resource: 'USER',
            resourceId: user.id,
            metadata: {
              userAgent: userAgent || 'Unknown',
              ipAddress: ipAddress || 'Unknown',
              role: user.role,
            },
          },
        });
        throw new UnauthorizedException('Invalid MFA code');
      }

      // E31: Audit log for successful MFA verification
      await this.prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'MFA_VERIFIED',
          resource: 'USER',
          resourceId: user.id,
          metadata: {
            userAgent: userAgent || 'Unknown',
            ipAddress: ipAddress || 'Unknown',
            role: user.role,
          },
        },
      });
    }

    this.logger.log(`User logged in: ${user.id} (${user.role})`);
    return this.issueTokenPair(user);
  }

  // ─── MFA: complete pending login ──────────────────────────────────────────

  async completeMfaLogin(mfaToken: string, code: string, ipAddress?: string, userAgent?: string) {
    const userId = await this.redis.get(`mfa:pending:${mfaToken}`);
    if (!userId) throw new UnauthorizedException('MFA token expired or invalid');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      omit: { mfaSecret: false },
      include: { vendorProfile: ACCOUNT_ACCESS_SELECT.vendorProfile },
    });
    if (!user || !user.mfaSecret) throw new UnauthorizedException();
    assertAccountAccess(user);

    const valid = await this.isValidMfaCode(code, user.mfaSecret);
    if (!valid) {
      // E31: Audit log for failed MFA verification during login completion
      await this.prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'MFA_LOGIN_COMPLETION_FAILED',
          resource: 'USER',
          resourceId: user.id,
          metadata: {
            userAgent: userAgent || 'Unknown',
            ipAddress: ipAddress || 'Unknown',
            role: user.role,
          },
        },
      });
      
      throw new UnauthorizedException('Invalid MFA code');
    }

    // E31: Audit log for successful MFA verification during login completion
    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'MFA_LOGIN_COMPLETION_SUCCESS',
        resource: 'USER',
        resourceId: user.id,
        metadata: {
          userAgent: userAgent || 'Unknown',
          ipAddress: ipAddress || 'Unknown',
          role: user.role,
        },
      },
    });

    await this.redis.del(`mfa:pending:${mfaToken}`);
    return this.issueTokenPair(user);
  }

  // ─── MFA: first-time setup during login ───────────────────────────────────

  async initiateMfaSetupLogin(mfaToken: string) {
    const user = await this.getMfaSetupLoginUser(mfaToken);
    return this.initiateMfaSetup(user.id);
  }

  async completeMfaSetupLogin(mfaToken: string, code: string, ipAddress?: string, userAgent?: string) {
    const user = await this.getMfaSetupLoginUser(mfaToken);
    await this.confirmMfaSetup(user.id, code);
    await this.redis.del(`mfa:setup-login:${mfaToken}`);

    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'MFA_SETUP_LOGIN_COMPLETED',
        resource: 'USER',
        resourceId: user.id,
        metadata: {
          userAgent: userAgent || 'Unknown',
          ipAddress: ipAddress || 'Unknown',
          role: user.role,
        },
      },
    });

    return this.issueTokenPair({ ...user, mfaEnabled: true });
  }

  private async getMfaSetupLoginUser(mfaToken: string) {
    const userId = await this.redis.get(`mfa:setup-login:${mfaToken}`);
    if (!userId) throw new UnauthorizedException('MFA setup session expired — please sign in again');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException();
    if (user.mfaEnabled) throw new ConflictException('MFA already enabled');
    return user;
  }

  // ─── MFA: setup ───────────────────────────────────────────────────────────

  async initiateMfaSetup(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.mfaEnabled) throw new ConflictException('MFA already enabled');

    const secret = generateSecret();
    const otpAuthUrl = generateURI({ secret, label: user.email, issuer: 'Amana' });
    const qrCodeDataUrl = await toDataURL(otpAuthUrl);

    // Store secret temporarily in Redis until confirmed
    await this.redis.setex(`mfa:setup:${userId}`, MFA_PENDING_TTL_SECONDS, secret);

    return { secret, qrCodeDataUrl };
  }

  async confirmMfaSetup(userId: string, code: string) {
    const secret = await this.redis.get(`mfa:setup:${userId}`);
    if (!secret) throw new BadRequestException('MFA setup session expired — please start again');

    const valid = await this.isValidMfaCode(code, secret);
    if (!valid) throw new UnauthorizedException('Invalid code — check your authenticator app');

    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true, mfaSecret: secret },
    });
    await this.redis.del(`mfa:setup:${userId}`);
    return { message: 'MFA enabled successfully' };
  }

  async disableMfa(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, omit: { mfaSecret: false } });
    if (!user.mfaEnabled || !user.mfaSecret) throw new BadRequestException('MFA is not enabled');
    if (isMfaMandatory(user.role)) throw new ForbiddenException('Your role requires two-factor authentication');

    const valid = await this.isValidMfaCode(code, user.mfaSecret);
    if (!valid) throw new UnauthorizedException('Invalid MFA code');

    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    return { message: 'MFA disabled' };
  }

  // ─── Token refresh ────────────────────────────────────────────────────────

  async refresh(token: string) {
    let payload: JwtPayload;
    try {
      payload = this.jwt.verify<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const stored = await this.prisma.refreshToken.findUnique({ where: { token } });
    if (!stored || stored.expiresAt < new Date()) {
      if (stored) await this.prisma.refreshToken.delete({ where: { token } });
      throw new UnauthorizedException('Refresh token revoked or expired');
    }

    // Rotate: delete old, issue new
    await this.prisma.refreshToken.delete({ where: { token } });
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, phone: true, mfaEnabled: true, createdAt: true, ...ACCOUNT_ACCESS_SELECT },
    });
    if (!user) throw new UnauthorizedException('User not found');
    assertAccountAccess(user);
    return this.issueTokenPair(user);
  }

  // ─── Logout ───────────────────────────────────────────────────────────────

  async logout(refreshToken: string, ipAddress?: string, userAgent?: string) {
    // Get the user ID from the refresh token
    let payload: JwtPayload;
    try {
      payload = this.jwt.verify<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // E31: Audit log for logout
    await this.prisma.auditLog.create({
      data: {
        actorId: payload.sub,
        action: 'LOGOUT',
        resource: 'USER',
        resourceId: payload.sub,
        metadata: {
          userAgent: userAgent || 'Unknown',
          ipAddress: ipAddress || 'Unknown',
        },
      },
    });

    await this.prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
    return { message: 'Logged out' };
  }

  // ─── Password reset ───────────────────────────────────────────────────────

  async forgotPassword(email: string) {
    // Not awaited, and the reply is always the same: neither its words nor its speed may reveal who has an account
    void this.sendResetLink(email).catch((error: unknown) => {
      this.logger.error(`A password reset email was not sent: ${error instanceof Error ? error.message : 'Unknown error'}`);
    });
    return { message: 'If that email is registered, a reset link has been sent.' };
  }

  private async sendResetLink(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) return;
    // Keeps a stranger from filling someone's inbox
    if (await this.redis.get(`pwd:reset-sent:${user.id}`)) return;
    await this.redis.setex(`pwd:reset-sent:${user.id}`, RESET_EMAIL_PAUSE_SECONDS, '1');

    const token = uuidv4();
    await this.redis.setex(`pwd:reset:${token}`, RESET_TOKEN_TTL_SECONDS, user.id);
    const link = `${webAppUrl()}/reset-password?token=${token}`;

    if (this.sender.canSendEmail()) {
      await this.sender.sendEmail({
        to: user.email,
        subject: 'Reset your Amana password',
        text: `Hello,\n\nOpen this link to choose a new password. It works once, for 30 minutes:\n\n${link}\n\nIf you did not ask for this, you can ignore this email. Your password stays the same.\n\nAmana`,
        key: token,
      });
    } else if (this.config.get('NODE_ENV') === 'production') {
      this.logger.error('A password reset was asked for, but no email service is set up');
    } else {
      this.logger.warn(`[DEV ONLY] Password reset link for ${email}: ${link}`);
    }
  }

  // The first password of a staff account. Later ones go through forgotPassword.
  async sendStaffInvitation(user: { id: string; email: string; name: string }) {
    const token = uuidv4();
    await this.redis.setex(`pwd:reset:${token}`, INVITATION_TTL_SECONDS, user.id);
    const link = `${webAppUrl()}/reset-password?token=${token}`;
    if (!this.canInviteStaff()) throw new ServiceUnavailableException(NO_EMAIL_SERVICE);
    if (!this.sender.canSendEmail()) {
      this.logger.warn(`[DEV ONLY] Staff invitation link for ${user.email}: ${link}`);
      return;
    }
    await this.sender.sendEmail({
      to: user.email,
      subject: 'Your Amana staff account',
      text: `Hello ${user.name},\n\nYou now have a staff account at Amana. Open this link within 3 days to choose your password:\n\n${link}\n\nWhen you sign in, you set up an authenticator app on your phone. You need it every time.\n\nAmana`,
      key: token,
    });
  }

  canInviteStaff() {
    return this.sender.canSendEmail() || this.config.get('NODE_ENV') !== 'production';
  }

  async resetPassword(token: string, newPassword: string) {
    const userId = await this.redis.get(`pwd:reset:${token}`);
    if (!userId) throw new BadRequestException('This link has expired or was already used.');

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });

    // Revoke token and all refresh tokens for this user
    await this.redis.del(`pwd:reset:${token}`);
    await this.prisma.refreshToken.deleteMany({ where: { userId } });

    return { message: 'Password reset successfully. Please log in again.' };
  }

  // ─── Validate user (used by local strategy internally) ───────────────────

  async validateUser(email: string, password: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({ where: { email }, omit: { passwordHash: false } });
    if (!user || !user.isActive) return null;
    const match = await bcrypt.compare(password, user.passwordHash);
    return match ? { id: user.id, email: user.email, role: user.role } : null;
  }

  // ─── Internal ─────────────────────────────────────────────────────────────

  private async isValidMfaCode(code: string, secret: string): Promise<boolean> {
    // otplib throws on non-digits, and otherwise resolves to an object that is truthy even for a wrong code
    if (!/^\d{6}$/.test(code)) return false;
    const result = await otpVerify({ token: code, secret });
    return result.valid;
  }

  private async issueTokenPair(user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    mfaEnabled: boolean;
    createdAt: Date;
  }) {
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };

    const accessToken = this.jwt.sign(payload, {
      secret: this.config.getOrThrow<string>('JWT_SECRET'),
      expiresIn: this.config.get('JWT_EXPIRES_IN', '15m'),
    });

    const refreshExpiresIn = this.config.get('JWT_REFRESH_EXPIRES_IN', '7d');
    const refreshToken = this.jwt.sign(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: refreshExpiresIn,
      // Tokens issued in the same second would otherwise be identical and break the unique constraint
      jwtid: uuidv4(),
    });

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: { userId: user.id, token: refreshToken, expiresAt },
    });

    // Prune old refresh tokens for this user (keep last 5 devices)
    const tokens = await this.prisma.refreshToken.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      skip: 5,
    });
    if (tokens.length > 0) {
      await this.prisma.refreshToken.deleteMany({
        where: { id: { in: tokens.map((t) => t.id) } },
      });
    }

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        mfaEnabled: user.mfaEnabled,
        createdAt: user.createdAt,
      },
    };
  }

  async getUserById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, phone: true, role: true, mfaEnabled: true, createdAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
