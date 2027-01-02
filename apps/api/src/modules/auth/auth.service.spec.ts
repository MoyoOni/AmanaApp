import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

import { AuthService } from './auth.service';
import { PrismaService } from '../../db/prisma.service';
import { MessageSender } from '../notifications/message-sender.service';
import { RedisService } from '../../db/redis.service';
import { UserRole } from '@prisma/client';

// otplib ships ESM-only sub-packages; mock the whole module for unit tests
jest.mock('otplib', () => ({
  generateSecret: jest.fn().mockReturnValue('MOCK_SECRET_BASE32'),
  generateURI: jest.fn().mockReturnValue('otpauth://totp/Amana:test%40example.ng?secret=MOCK&issuer=Amana'),
  // Same shape as the real library: async, and an object even when the code is wrong
  verify: jest.fn(async ({ token }: { token: string }) => ({ valid: token === '123456' })),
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
    findUniqueOrThrow: jest.fn(),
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

const senderMock = { canSendEmail: jest.fn(), sendEmail: jest.fn() };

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
        { provide: MessageSender, useValue: senderMock },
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

  describe('MFA codes', () => {
    const mfaUser = { ...mockUser, mfaEnabled: true, mfaSecret: 'secret' };
    const credentials = { email: 'ada@example.ng', password: 'password123' };

    beforeEach(() => {
      prismaMock.user.findUnique.mockResolvedValue(mfaUser);
      prismaMock.user.findUniqueOrThrow.mockResolvedValue(mfaUser);
      redisMock.get.mockResolvedValue('user-1');
    });

    it.each(['000000', 'abcdef'])('rejects the wrong code %s everywhere', async (code) => {
      await expect(service.login({ ...credentials, mfaCode: code })).rejects.toThrow('Invalid MFA code');
      await expect(service.completeMfaLogin('token', code)).rejects.toThrow('Invalid MFA code');
      await expect(service.confirmMfaSetup('user-1', code)).rejects.toThrow('Invalid code');
      await expect(service.disableMfa('user-1', code)).rejects.toThrow('Invalid MFA code');
      expect(jwtMock.sign).not.toHaveBeenCalled();
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it('lets buyers turn MFA off, but not staff', async () => {
      await service.disableMfa('user-1', '123456');
      expect(prismaMock.user.update).toHaveBeenCalledTimes(1);

      prismaMock.user.findUniqueOrThrow.mockResolvedValue({ ...mfaUser, role: 'FINANCE' });
      await expect(service.disableMfa('user-1', '123456')).rejects.toThrow('Your role requires');
      expect(prismaMock.user.update).toHaveBeenCalledTimes(1);
    });

    it('accepts the right code', async () => {
      await expect(service.login({ ...credentials, mfaCode: '123456' })).resolves.toHaveProperty('accessToken');
      await expect(service.completeMfaLogin('token', '123456')).resolves.toHaveProperty('accessToken');
    });
  });

  describe('accounts that are switched off', () => {
    const suspended = { ...mockUser, role: UserRole.VENDOR, vendorProfile: { status: 'SUSPENDED' } };
    const mfa = { mfaEnabled: true, mfaSecret: 'secret' };

    beforeEach(() => {
      redisMock.get.mockResolvedValue('user-1');
      jwtMock.verify.mockReturnValue({ sub: 'user-1' });
      prismaMock.refreshToken.findUnique.mockResolvedValue({ expiresAt: new Date(Date.now() + 60_000) });
    });

    it.each([
      ['deactivated user', { ...mockUser, isActive: false }, 'not active'],
      ['suspended vendor', suspended, 'vendor account is suspended'],
    ])('should not renew or finish a sign-in for a %s', async (_label, user, message) => {
      prismaMock.user.findUnique.mockResolvedValue({ ...user, ...mfa });

      await expect(service.refresh('token')).rejects.toThrow(message);
      await expect(service.completeMfaLogin('token', '123456')).rejects.toThrow(message);
      expect(jwtMock.sign).not.toHaveBeenCalled();
    });

    it('should tell a suspended vendor why, but only with the right password', async () => {
      prismaMock.user.findUnique.mockResolvedValue(suspended);

      await expect(service.login({ email: suspended.email, password: 'password123' })).rejects.toThrow('suspended');
      await expect(service.login({ email: suspended.email, password: 'wrong' })).rejects.toThrow('Invalid credentials');
    });
  });

  describe('required MFA setup', () => {
    const redisStore = (entries: Record<string, string>) =>
      redisMock.get.mockImplementation(async (key: string) => entries[key] ?? null);

    it.each([UserRole.ADMIN, UserRole.FINANCE])('gives %s a setup token instead of access', async (role) => {
      prismaMock.user.findUnique.mockResolvedValue({ ...mockUser, role });

      const result = await service.login({ email: 'ada@example.ng', password: 'password123' });

      expect(result).toEqual({ requiresMfaSetup: true, mfaToken: expect.any(String) });
      expect(jwtMock.sign).not.toHaveBeenCalled();
    });

    it('grants access only after the code is confirmed', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ ...mockUser, role: UserRole.ADMIN });
      redisStore({ 'mfa:setup-login:tok': 'user-1', 'mfa:setup:user-1': 'secret' });

      await expect(service.completeMfaSetupLogin('tok', '000000')).rejects.toThrow(UnauthorizedException);
      expect(jwtMock.sign).not.toHaveBeenCalled();

      const result = await service.completeMfaSetupLogin('tok', '123456');
      expect(result).toHaveProperty('accessToken');
      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { mfaEnabled: true, mfaSecret: 'secret' },
      });
      expect(redisMock.del).toHaveBeenCalledWith('mfa:setup-login:tok');
    });

    it('does not accept a normal MFA login token for setup', async () => {
      redisStore({ 'mfa:pending:tok': 'user-1' });
      await expect(service.initiateMfaSetupLogin('tok')).rejects.toThrow(UnauthorizedException);
    });

    it('cannot replace MFA that is already enabled', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ ...mockUser, mfaEnabled: true, mfaSecret: 'secret' });
      redisStore({ 'mfa:setup-login:tok': 'user-1', 'mfa:setup:user-1': 'other' });
      await expect(service.completeMfaSetupLogin('tok', '123456')).rejects.toThrow(ConflictException);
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

  describe('staff invitations', () => {
    const person = { id: 'staff-1', email: 'ngozi@amana.ng', name: 'Ngozi' };

    it('emails a link that works for three days', async () => {
      senderMock.canSendEmail.mockReturnValue(true);
      await service.sendStaffInvitation(person);
      const [key, seconds, userId] = redisMock.setex.mock.calls[0];
      expect([seconds, userId]).toEqual([3 * 24 * 60 * 60, 'staff-1']);
      expect(senderMock.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: person.email, text: expect.stringContaining(`/reset-password?token=${key.replace('pwd:reset:', '')}`) }),
      );
    });

    it('refuses on the live site while no email can be sent', async () => {
      senderMock.canSendEmail.mockReturnValue(false);
      configMock.get.mockReturnValueOnce('production');
      await expect(service.sendStaffInvitation(person)).rejects.toThrow('email service is not set up');
    });
  });

  describe('resetPassword', () => {
    it('saves the new password, and ends the link and the other sessions', async () => {
      redisMock.get.mockResolvedValue('user-1');
      await service.resetPassword('token-1', 'a-new-password');
      const { passwordHash } = prismaMock.user.update.mock.calls[0][0].data;
      expect(bcrypt.compareSync('a-new-password', passwordHash)).toBe(true);
      expect(redisMock.del).toHaveBeenCalledWith('pwd:reset:token-1');
      expect(prismaMock.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
    });

    it('refuses a link that was used or is too old', async () => {
      redisMock.get.mockResolvedValue(null);
      await expect(service.resetPassword('token-1', 'a-new-password')).rejects.toThrow('expired or was already used');
      expect(prismaMock.user.update).not.toHaveBeenCalled();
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
      await new Promise(setImmediate);

      expect(redisMock.setex).toHaveBeenCalledWith(
        expect.stringMatching(/^pwd:reset:/),
        1800,
        mockUser.id,
      );
    });

    describe('with an email service', () => {
      const ask = async () => {
        const reply = await service.forgotPassword('ada@example.ng');
        // The email goes out after the reply
        await new Promise(setImmediate);
        return reply;
      };

      beforeEach(() => {
        prismaMock.user.findUnique.mockResolvedValue(mockUser);
        redisMock.get.mockResolvedValue(null);
        senderMock.canSendEmail.mockReturnValue(true);
        senderMock.sendEmail.mockResolvedValue(undefined);
      });

      it('emails a link with the saved token', async () => {
        await ask();
        const key = redisMock.setex.mock.calls.map(([name]) => String(name)).find((name) => name.startsWith('pwd:reset:'));
        expect(senderMock.sendEmail).toHaveBeenCalledWith(
          expect.objectContaining({ to: mockUser.email, text: expect.stringContaining(`/reset-password?token=${key?.replace('pwd:reset:', '')}`) }),
        );
      });

      it('gives the same reply when sending fails', async () => {
        senderMock.sendEmail.mockRejectedValue(new Error('down'));
        expect((await ask()).message).toContain('If that email');
      });

      it('sends nothing to a switched-off account, or twice within a minute', async () => {
        prismaMock.user.findUnique.mockResolvedValueOnce({ ...mockUser, isActive: false });
        await ask();
        redisMock.get.mockResolvedValueOnce('1');
        await ask();
        expect(senderMock.sendEmail).not.toHaveBeenCalled();
      });
    });
  });
});
