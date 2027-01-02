import { randomBytes } from 'node:crypto';

import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../db/prisma.service';
import { AuthService, NO_EMAIL_SERVICE } from '../auth/auth.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

import { type InviteStaffDto, STAFF_ROLES } from './dto/staff.dto';

const STAFF_FIELDS = {
  id: true, name: true, email: true, phone: true, role: true, isActive: true, mfaEnabled: true, createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  list() {
    return this.prisma.user.findMany({
      where: { role: { in: STAFF_ROLES } },
      select: STAFF_FIELDS,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async invite(dto: InviteStaffDto, actor: AuthUser, ipAddress: string) {
    if (!this.auth.canInviteStaff()) throw new ServiceUnavailableException(NO_EMAIL_SERVICE);
    const existing = await this.prisma.user.findFirst({ where: { OR: [{ email: dto.email }, { phone: dto.phone }] }, select: { id: true } });
    // A buyer's or vendor's account keeps its orders, so staff always get an account of their own
    if (existing) throw new ConflictException('There is already an account with this email or phone number');

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        // Nobody knows this password. The person chooses their own from the email.
        data: { ...dto, passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 10) },
        select: STAFF_FIELDS,
      });
      await this.record(tx, 'STAFF_INVITED', created.id, actor, ipAddress, { role: dto.role });
      return created;
    });
    return { ...user, isEmailSent: await this.sendInvitation(user) };
  }

  async inviteAgain(id: string) {
    const user = await this.findStaff(id);
    if (!user.isActive) throw new BadRequestException('Switch this account on first');
    return { id, isEmailSent: await this.sendInvitation(user) };
  }

  async activate(id: string, actor: AuthUser, ipAddress: string) {
    await this.findStaff(id);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id }, data: { isActive: true }, select: STAFF_FIELDS });
      await this.record(tx, 'USER_ACTIVATED', id, actor, ipAddress, {});
      return user;
    });
  }

  // For a lost phone. The person signs in with their password and sets up a new authenticator.
  async resetAuthenticator(id: string, reason: string, actor: AuthUser, ipAddress: string) {
    if (id === actor.id) throw new ForbiddenException('Another Admin must reset your authenticator');
    await this.findStaff(id);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { mfaEnabled: false, mfaSecret: null, sessionsEndedAt: new Date() },
        select: STAFF_FIELDS,
      });
      await tx.refreshToken.deleteMany({ where: { userId: id } });
      await this.record(tx, 'MFA_RESET', id, actor, ipAddress, { reason });
      return user;
    });
  }

  private async findStaff(id: string) {
    const user = await this.prisma.user.findFirst({ where: { id, role: { in: STAFF_ROLES } }, select: STAFF_FIELDS });
    if (!user) throw new NotFoundException('Staff account not found');
    return user;
  }

  // The account exists by now, so a failed email must not look like a failed account
  private async sendInvitation(user: { id: string; email: string; name: string }) {
    try {
      await this.auth.sendStaffInvitation(user);
      return true;
    } catch {
      return false;
    }
  }

  private async record(
    tx: Pick<Prisma.TransactionClient, 'auditLog'>,
    action: string,
    resourceId: string,
    actor: AuthUser,
    ipAddress: string,
    metadata: Prisma.InputJsonObject,
  ) {
    await tx.auditLog.create({ data: { actorId: actor.id, action, resource: 'USER', resourceId, ipAddress, metadata } });
  }
}
