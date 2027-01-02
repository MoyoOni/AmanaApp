import { ExecutionContext, Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { lastValueFrom, of, throwError } from 'rxjs';

import { PrismaService } from '../../db/prisma.service';

import { ActivityLogInterceptor } from './activity-log.interceptor';

describe('ActivityLogInterceptor', () => {
  const prisma = { auditLog: { create: jest.fn() } };
  const request = {
    method: 'PATCH',
    route: { path: '/api/v1/admin/requests/:id/status' },
    params: { id: 'req-1' },
    body: { status: 'SOURCING', bankAccount: '0123456789' },
    ip: '10.0.0.1',
    user: { id: 'staff-1' },
  };
  const contextFor = (changes: object): ExecutionContext => new ExecutionContextHost([{ ...request, ...changes }]);
  let interceptor: ActivityLogInterceptor;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [ActivityLogInterceptor, { provide: PrismaService, useValue: prisma }],
    }).compile();
    interceptor = moduleRef.get(ActivityLogInterceptor);
  });

  it('should record who changed what, without the body', async () => {
    await lastValueFrom(interceptor.intercept(contextFor({}), { handle: () => of({ id: 'req-1' }) }));

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'staff-1',
        action: 'PATCH /admin/requests/:id/status',
        resource: 'REQUEST',
        resourceId: 'req-1',
        ipAddress: '10.0.0.1',
        metadata: { newStatus: 'SOURCING' },
      },
    });
  });

  it.each([
    ['reads', { method: 'GET' }],
    ['sign-in routes', { route: { path: '/api/v1/auth/logout' } }],
    ['visitors who are not signed in', { user: undefined }],
  ])('should not record %s', async (_name, changes) => {
    await lastValueFrom(interceptor.intercept(contextFor(changes), { handle: () => of({}) }));

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('should not record a change that was refused', async () => {
    const refused = interceptor.intercept(contextFor({}), { handle: () => throwError(() => new Error('refused')) });

    await expect(lastValueFrom(refused)).rejects.toThrow('refused');
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('should still return the result when the log cannot be written', async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    prisma.auditLog.create.mockRejectedValue(new Error('database is down'));

    const saved = interceptor.intercept(contextFor({}), { handle: () => of({ id: 'req-1' }) });

    await expect(lastValueFrom(saved)).resolves.toEqual({ id: 'req-1' });
  });
});
