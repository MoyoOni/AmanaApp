import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, name: true, email: true, phone: true,
        role: true, mfaEnabled: true, isActive: true, createdAt: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        skip, take: limit,
        select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count(),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async updateRole(actorId: string, targetId: string, role: UserRole, actor: AuthUser) {
    if (actor.role !== UserRole.ADMIN) throw new ForbiddenException();
    if (actorId === targetId) throw new ForbiddenException('Cannot change your own role');
    
    // Get the user whose role will be changed before the update
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetId },
    });
    
    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }
    
    const updatedUser = await this.prisma.user.update({
      where: { id: targetId },
      data: { role },
      select: { id: true, email: true, role: true },
    });
    
    // E31: Audit log for role change
    await this.prisma.auditLog.create({
      data: {
        actorId: actorId,
        action: 'ROLE_CHANGED',
        resource: 'USER',
        resourceId: targetId,
        metadata: {
          previousRole: targetUser.role,
          newRole: role,
          changedBy: actorId,
          userAgent: 'TODO: Get from request',
          ipAddress: 'TODO: Get from request',
        },
      },
    });
    
    return updatedUser;
  }

  async deactivate(targetId: string, actor: AuthUser) {
    if (actor.role !== UserRole.ADMIN) throw new ForbiddenException();
    
    const user = await this.prisma.user.findUnique({
      where: { id: targetId },
    });
    
    if (!user) {
      throw new NotFoundException('User not found');
    }
    
    const deactivatedUser = await this.prisma.user.update({
      where: { id: targetId },
      data: { isActive: false },
      select: { id: true, email: true, isActive: true },
    });
    
    // E31: Audit log for deactivation
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'USER_DEACTIVATED',
        resource: 'USER',
        resourceId: targetId,
        metadata: {
          previousActiveStatus: user.isActive,
          newActiveStatus: false,
          deactivatedBy: actor.id,
          userAgent: 'TODO: Get from request',
          ipAddress: 'TODO: Get from request',
        },
      },
    });
    
    return deactivatedUser;
  }
}