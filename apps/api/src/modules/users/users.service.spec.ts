import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';

import { UsersService } from './users.service';

describe('UsersService', () => {
  const prisma = {
    user: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn(), update: jest.fn() },
    auditLog: { create: jest.fn() },
  };
  const admin = { id: 'admin-1', email: 'admin@example.com', role: UserRole.ADMIN };
  const finance = { ...admin, id: 'finance-1', role: UserRole.FINANCE };
  let service: UsersService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('should list users in pages', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'user-1' }]);
    prisma.user.count.mockResolvedValue(41);

    await expect(service.findAll(3, 20)).resolves.toEqual({
      data: [{ id: 'user-1' }],
      meta: { total: 41, page: 3, limit: 20, totalPages: 3 },
    });
    expect(prisma.user.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 40, take: 20 }));
  });

  it('should report a missing user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.findById('nobody')).rejects.toThrow('User not found');
    await expect(service.deactivate('nobody', admin, '::1')).rejects.toThrow('User not found');
    await expect(service.updateRole(admin.id, 'nobody', UserRole.AGENT, admin, '::1')).rejects.toThrow('Target user not found');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('should record who changed a role, and what it was before', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', role: UserRole.BUYER });
    prisma.user.update.mockResolvedValue({ id: 'user-1', role: UserRole.AGENT });

    await expect(service.updateRole(admin.id, 'user-1', UserRole.AGENT, admin, '::1')).resolves.toHaveProperty('role', UserRole.AGENT);

    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      actorId: admin.id,
      action: 'ROLE_CHANGED',
      resourceId: 'user-1',
      metadata: { previousRole: UserRole.BUYER, newRole: UserRole.AGENT },
    });
  });

  it('should not let anyone change their own role, or anyone but an admin change roles', async () => {
    await expect(service.updateRole(admin.id, admin.id, UserRole.BUYER, admin, '::1')).rejects.toThrow('Cannot change your own role');
    await expect(service.updateRole(finance.id, 'user-1', UserRole.ADMIN, finance, '::1')).rejects.toThrow('Forbidden');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('should let only an admin switch an account off, and record it', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', isActive: true });

    await expect(service.deactivate('user-1', finance, '::1')).rejects.toThrow('Forbidden');
    await service.deactivate('user-1', admin, '::1');

    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.user.update.mock.calls[0][0]).toMatchObject({ where: { id: 'user-1' }, data: { isActive: false } });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({ actorId: admin.id, action: 'USER_DEACTIVATED' });
  });
});
