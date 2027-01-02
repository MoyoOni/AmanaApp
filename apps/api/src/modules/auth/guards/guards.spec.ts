import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { UserRole, VendorStatus } from '@prisma/client';
import request from 'supertest';

import { PrismaService } from '../../../db/prisma.service';
import { AdminController } from '../../admin/admin.controller';
import { SourcingController } from '../../admin/sourcing.controller';
import { Public } from '../decorators/public.decorator';
import { Roles, ROLES_KEY } from '../decorators/roles.decorator';
import { JwtStrategy } from '../strategies/jwt.strategy';

import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

@Controller()
@Roles(UserRole.ADMIN)
class ExampleController {
  @Get('staff')
  staff() {
    return 'ok';
  }

  @Get('vendor')
  @Roles(UserRole.VENDOR)
  vendor() {
    return 'ok';
  }
}

@Controller()
class OpenController {
  @Get('open')
  @Public()
  open() {
    return 'ok';
  }

  @Get('any-user')
  anyUser() {
    return 'ok';
  }
}

describe('access guards', () => {
  const secret = 'test-secret-that-is-long-enough-1234';
  const jwt = new JwtService({ secret });
  const prisma = { user: { findUnique: jest.fn() } };
  let app: INestApplication;

  const signIn = (role: UserRole, account: object = {}) => {
    prisma.user.findUnique.mockResolvedValue({ isActive: true, role, vendorProfile: null, ...account });
    return `Bearer ${jwt.sign({ sub: 'user-1', email: 'a@b.test', role })}`;
  };
  const open = async (path: string, token?: string) => {
    const call = request(app.getHttpServer()).get(path);
    return (await (token ? call.set('Authorization', token) : call)).status;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ExampleController, OpenController],
      providers: [
        JwtStrategy,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { getOrThrow: () => secret } },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = await moduleRef.createNestApplication().init();
  });

  afterAll(() => app.close());

  it('should need a sign-in unless the route is public', async () => {
    expect(await open('/open')).toBe(200);
    expect(await open('/any-user')).toBe(401);
    expect(await open('/any-user', signIn(UserRole.BUYER))).toBe(200);
  });

  it('should refuse a token that is forged or expired', async () => {
    signIn(UserRole.ADMIN);
    const payload = { sub: 'user-1', email: 'a@b.test', role: UserRole.ADMIN };

    expect(await open('/staff', `Bearer ${jwt.sign(payload, { secret: 'another-secret' })}`)).toBe(401);
    expect(await open('/staff', `Bearer ${jwt.sign(payload, { expiresIn: -10 })}`)).toBe(401);
  });

  it('should only let the named roles in', async () => {
    expect(await open('/staff', signIn(UserRole.ADMIN))).toBe(200);
    for (const role of [UserRole.BUYER, UserRole.VENDOR, UserRole.AGENT, UserRole.INVESTOR]) {
      expect(await open('/staff', signIn(role))).toBe(403);
    }
  });

  it('should use the roles on the route instead of those on the controller', async () => {
    expect(await open('/vendor', signIn(UserRole.VENDOR))).toBe(200);
    expect(await open('/vendor', signIn(UserRole.ADMIN))).toBe(403);
  });

  it('should end access at once when an account is switched off or a vendor is suspended', async () => {
    expect(await open('/any-user', signIn(UserRole.BUYER, { isActive: false }))).toBe(401);
    expect(await open('/vendor', signIn(UserRole.VENDOR, { vendorProfile: { status: VendorStatus.SUSPENDED } }))).toBe(401);
  });

  it.each([AdminController, SourcingController])('should keep every route of %p for staff', (controller) => {
    const classRoles: UserRole[] = Reflect.getMetadata(ROLES_KEY, controller) ?? [];
    for (const name of Object.getOwnPropertyNames(controller.prototype).filter((key) => key !== 'constructor')) {
      const handler: unknown = Reflect.get(controller.prototype, name);
      const roles: UserRole[] = (typeof handler === 'function' && Reflect.getMetadata(ROLES_KEY, handler)) || classRoles;
      expect(roles.length).toBeGreaterThan(0);
      expect(roles.filter((role) => role !== UserRole.ADMIN && role !== UserRole.FINANCE)).toEqual([]);
    }
  });
});
