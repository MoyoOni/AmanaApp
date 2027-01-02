import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { AuthService } from '../auth/auth.service';

import { StaffService } from './staff.service';

// Published as an ES module, which Jest cannot load here
jest.mock('otplib', () => ({}));

describe('StaffService', () => {
  const auth = { canInviteStaff: jest.fn(), sendStaffInvitation: jest.fn() };
  const prisma = {
    $transaction: jest.fn(),
    user: { create: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    refreshToken: { deleteMany: jest.fn() },
    auditLog: { create: jest.fn() },
  };
  const admin = { id: 'admin-1', email: 'admin@amana.ng', role: UserRole.ADMIN };
  const person = { name: 'Ngozi', email: 'ngozi@amana.ng', phone: '+2348031234567', role: UserRole.FINANCE };
  const account = { id: 'staff-1', ...person, isActive: true, mfaEnabled: true };
  let service: StaffService;

  beforeEach(async () => {
    jest.resetAllMocks();
    auth.canInviteStaff.mockReturnValue(true);
    prisma.$transaction.mockImplementation((work: (tx: typeof prisma) => unknown) => work(prisma));
    prisma.user.create.mockResolvedValue(account);
    prisma.user.update.mockResolvedValue(account);
    const moduleRef = await Test.createTestingModule({
      providers: [StaffService, { provide: PrismaService, useValue: prisma }, { provide: AuthService, useValue: auth }],
    }).compile();
    service = moduleRef.get(StaffService);
  });

  it('should list staff only', async () => {
    await service.list();
    expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({ role: { in: ['ADMIN', 'FINANCE'] } });
  });

  it('should make an account nobody knows the password of, record it, and email the link', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(service.invite(person, admin, '::1')).resolves.toEqual({ ...account, isEmailSent: true });

    expect(prisma.user.create.mock.calls[0][0].data).toEqual({ ...person, passwordHash: expect.stringMatching(/^\$2/) });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({ actorId: 'admin-1', action: 'STAFF_INVITED', resourceId: 'staff-1' });
    expect(auth.sendStaffInvitation).toHaveBeenCalledWith(account);
  });

  it('should say so when the account exists but its email failed', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    auth.sendStaffInvitation.mockRejectedValue(new Error('down'));
    await expect(service.invite(person, admin, '::1')).resolves.toHaveProperty('isEmailSent', false);
  });

  it('should refuse an email or phone in use, and refuse while no email can be sent', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'buyer-1' });
    await expect(service.invite(person, admin, '::1')).rejects.toThrow('already an account');
    auth.canInviteStaff.mockReturnValue(false);
    await expect(service.invite(person, admin, '::1')).rejects.toThrow('email service is not set up');
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('should send the link again only to an account that is on', async () => {
    prisma.user.findFirst.mockResolvedValueOnce(account).mockResolvedValue({ ...account, isActive: false });
    await expect(service.inviteAgain('staff-1')).resolves.toEqual({ id: 'staff-1', isEmailSent: true });
    await expect(service.inviteAgain('staff-1')).rejects.toThrow('Switch this account on first');
  });

  it('should switch an account on again and record it', async () => {
    prisma.user.findFirst.mockResolvedValue(account);
    await service.activate('staff-1', admin, '::1');
    expect(prisma.user.update.mock.calls[0][0]).toMatchObject({ where: { id: 'staff-1' }, data: { isActive: true } });
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('USER_ACTIVATED');
  });

  it('should remove a lost authenticator, sign the person out everywhere, and record why', async () => {
    prisma.user.findFirst.mockResolvedValue(account);

    await service.resetAuthenticator('staff-1', 'Called her on her known number', admin, '::1');

    expect(prisma.user.update.mock.calls[0][0].data).toEqual({ mfaEnabled: false, mfaSecret: null, sessionsEndedAt: expect.any(Date) });
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'staff-1' } });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      actorId: 'admin-1', action: 'MFA_RESET', resourceId: 'staff-1', metadata: { reason: 'Called her on her known number' },
    });
  });

  it('should not let an Admin reset their own authenticator, or a customer’s', async () => {
    await expect(service.resetAuthenticator('admin-1', 'I lost my phone', admin, '::1')).rejects.toThrow('Another Admin');
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(service.resetAuthenticator('buyer-1', 'They lost a phone', admin, '::1')).rejects.toThrow('Staff account not found');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
