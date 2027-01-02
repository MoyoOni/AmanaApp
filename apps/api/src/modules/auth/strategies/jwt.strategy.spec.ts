import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { UserRole, VendorStatus } from '@prisma/client';

import { PrismaService } from '../../../db/prisma.service';

import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const prisma = { user: { findUnique: jest.fn() } };
  const payload = { sub: 'user-1', email: 'ada@example.ng', role: UserRole.VENDOR };
  let strategy: JwtStrategy;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: ConfigService, useValue: { getOrThrow: () => 'test-secret' } },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    strategy = moduleRef.get(JwtStrategy);
  });

  it.each([
    ['an active buyer', { isActive: true, role: UserRole.BUYER, vendorProfile: null }],
    ['an approved vendor', { isActive: true, role: UserRole.VENDOR, vendorProfile: { status: VendorStatus.APPROVED } }],
    [
      'a buyer whose vendor application was suspended',
      { isActive: true, role: UserRole.BUYER, vendorProfile: { status: VendorStatus.SUSPENDED } },
    ],
  ])('should accept %s', async (_label, user) => {
    prisma.user.findUnique.mockResolvedValue(user);

    await expect(strategy.validate(payload)).resolves.toHaveProperty('id', 'user-1');
  });

  it('should use the role someone has now, not the one they signed in with', async () => {
    prisma.user.findUnique.mockResolvedValue({ isActive: true, role: UserRole.BUYER, vendorProfile: null });

    await expect(strategy.validate(payload)).resolves.toHaveProperty('role', UserRole.BUYER);
  });

  it('should refuse a token from before someone’s sessions were ended', async () => {
    const ended = new Date('2027-01-04T10:00:00Z');
    prisma.user.findUnique.mockResolvedValue({ isActive: true, role: UserRole.ADMIN, vendorProfile: null, sessionsEndedAt: ended });
    const signedAt = (seconds: number) => strategy.validate({ ...payload, iat: ended.getTime() / 1000 + seconds });

    await expect(signedAt(-1)).rejects.toThrow(UnauthorizedException);
    await expect(signedAt(1)).resolves.toHaveProperty('id', 'user-1');
  });

  it.each([
    ['a deleted user', null],
    ['a deactivated user', { isActive: false, role: UserRole.BUYER, vendorProfile: null }],
    ['a suspended vendor', { isActive: true, role: UserRole.VENDOR, vendorProfile: { status: VendorStatus.SUSPENDED } }],
    ['a deactivated vendor', { isActive: true, role: UserRole.VENDOR, vendorProfile: { status: VendorStatus.DEACTIVATED } }],
  ])('should refuse %s', async (_label, user) => {
    prisma.user.findUnique.mockResolvedValue(user);

    await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);
  });
});
