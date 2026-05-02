import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

import { AuthService } from './auth.service';
import { PrismaService } from '../../db/prisma.service';
import { RedisService } from '../../db/redis.service';
import { UserRole } from '@prisma/client';

// otplib ships ESM-only sub-packages; mock the whole module for unit tests
jest.mock('otplib', () => ({
  generateSecret: jest.fn().mockReturnValue('MOCK_SECRET_BASE32'),
  generateURI: jest.fn().mockReturnValue('otpauth://totp/Amana:test%40example.ng?secret=MOCK&issuer=Amana'),
  verify: jest.fn().mockReturnValue(true),
}));

// qrcode is also ESM; mock it
jest.mock('qrcode', () => ({
  toDataURL: jest.fn().mockResolvedValue('data:image/png;base64,MOCK'),
}));

// ─── Minimal stubs ───────────────────────────────────────────────────────────

const mockUser = {
  id: 'user-1',
  email: 'ada@example.ng',
  phone: '+2348012345678',
  name: 'Ada',
  passwordHash: bcrypt.hashSync('password123', 1),
  role: UserRole.BUYER,
  isActive: true,
  mfaEnabled: false,
  mfaSecret: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const prismaMock = {
  user: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  refreshToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn().mockResolvedValue([]),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
  auditLog: {
    create: jest.fn(),
  },
};

const redisMock = {
  setex: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
};

const jwtMock = {
  sign: jest.fn().mockReturnValue('signed-token'),
  verify: jest.fn(),
};

const configMock = {
  getOrThrow: jest.fn((key: string) => {
    const map: Record<string, string> = {
      JWT_SECRET: 'test-secret-32-chars-xxxxxxxxxxxxxxxxx',
      JWT_REFRESH_SECRET: 'test-refresh-32-chars-xxxxxxxxxxxxxx',
    };
    return map[key];
  }),
  get: jest.fn().mockReturnValue('15m'),
};

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: RedisService, useValue: redisMock },
        { provide: JwtService, useValue: jwtMock },
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  describe('signup', () => {
    it('creates a new buyer and returns token pair', async () => {
      prismaMock.user.findFirst.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue(mockUser);
      prismaMock.refreshToken.create.mockResolvedValue({});

      const result = await service.signup({
        name: 'Ada',
        email: 'ada@example.ng',
        phone: '+2348012345678',
        password: 'password123',
      });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(prismaMock.user.create).toHaveBeenCalledTimes(1);
    });

    it('throws ConflictException when email already exists', async () => {
      prismaMock.user.findFirst.mockResolvedValue(mockUser);

      await expect(
        service.signup({ name: 'Ada', email: 'ada@example.ng', phone: '+2348012345678', password: 'password123' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('returns token pair for valid credentials', async () => {
      prismaMock.user.findUnique.mockResolvedValue(mockUser);
      prismaMock.refreshToken.create.mockResolvedValue({});

      const result = await service.login({ email: 'ada@example.ng', password: 'password123' });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('throws UnauthorizedException for wrong password', async () => {
      prismaMock.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.login({ email: 'ada@example.ng', password: 'wrongpassword' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for unknown email', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'unknown@example.ng', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for inactive user', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ ...mockUser, isActive: false });

      await expect(
        service.login({ email: 'ada@example.ng', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns requiresMfa=true when MFA enabled and no code provided', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ ...mockUser, mfaEnabled: true, mfaSecret: 'secret' });
      redisMock.setex.mockResolvedValue('OK');

      const result = await service.login({ email: 'ada@example.ng', password: 'password123' });

      expect(result).toHaveProperty('requiresMfa', true);
      expect(result).toHaveProperty('mfaToken');
    });
  });

  describe('refresh', () => {
    it('issues new token pair and deletes old refresh token', async () => {
      jwtMock.verify.mockReturnValue({ sub: 'user-1', email: 'ada@example.ng', role: UserRole.BUYER });
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        token: 'old-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 100_000),
      });
      prismaMock.user.findUnique.mockResolvedValue(mockUser);
      prismaMock.refreshToken.create.mockResolvedValue({});

      const result = await service.refresh('old-token');

      expect(result).toHaveProperty('accessToken');
      expect(prismaMock.refreshToken.delete).toHaveBeenCalledWith({ where: { token: 'old-token' } });
    });

    it('throws UnauthorizedException when refresh token not in DB', async () => {
      jwtMock.verify.mockReturnValue({ sub: 'user-1', email: 'ada@example.ng', role: UserRole.BUYER });
      prismaMock.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh('bad-token')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for invalid JWT', async () => {
      jwtMock.verify.mockImplementation(() => { throw new Error('invalid'); });

      await expect(service.refresh('bad-jwt')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('deletes refresh token', async () => {
      jwtMock.verify.mockReturnValue({ sub: 'user-1', email: 'ada@example.ng', role: UserRole.BUYER });
      prismaMock.user.findUnique.mockResolvedValue(mockUser);
      prismaMock.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      await service.logout('some-token');

      expect(prismaMock.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { token: 'some-token' } });
    });
  });

  describe('forgotPassword', () => {
    it('always returns same message regardless of email existence', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      const result = await service.forgotPassword('unknown@example.ng');
      expect(result.message).toContain('If that email');
    });

    it('stores reset token in Redis when user exists', async () => {
      prismaMock.user.findUnique.mockResolvedValue(mockUser);
      redisMock.setex.mockResolvedValue('OK');

      await service.forgotPassword('ada@example.ng');

      expect(redisMock.setex).toHaveBeenCalledWith(
        expect.stringMatching(/^pwd:reset:/),
        1800,
        mockUser.id,
      );
    });
  });
});
