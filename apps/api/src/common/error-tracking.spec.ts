import { type CallHandler, type ExecutionContext, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { lastValueFrom, throwError } from 'rxjs';

import { startErrorTracking } from './error-tracking';
import { SentryInterceptor } from './interceptors/sentry.interceptor';

jest.mock('@sentry/node', () => ({ init: jest.fn(), captureException: jest.fn() }));

describe('error tracking', () => {
  const saved = process.env.SENTRY_DSN;
  const context = {
    getType: () => 'http', getHandler: () => undefined, getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ path: '/api/v1/orders', url: '/api/v1/orders?token=secret', method: 'GET' }) }),
  } as unknown as ExecutionContext;
  const fail = (error: unknown) =>
    lastValueFrom(new SentryInterceptor().intercept(context, { handle: () => throwError(() => error) } as CallHandler));

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    process.env.SENTRY_DSN = 'https://key@example.test/1';
  });

  afterAll(() => {
    if (saved === undefined) delete process.env.SENTRY_DSN;
    else process.env.SENTRY_DSN = saved;
  });

  it('should start only with an address, and without personal data', () => {
    expect(startErrorTracking()).toBe(true);
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dataCollection: {
          userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, databaseQueryData: false, stackFrameVariables: false,
        },
      }),
    );
    delete process.env.SENTRY_DSN;
    expect(startErrorTracking()).toBe(false);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
  });

  it('should report our own failures, without the query, and not refusals', async () => {
    await expect(fail(new NotFoundException())).rejects.toThrow();
    expect(Sentry.captureException).not.toHaveBeenCalled();

    for (const error of [new Error('down'), new InternalServerErrorException()]) await expect(fail(error)).rejects.toThrow();
    expect(Sentry.captureException).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(jest.mocked(Sentry.captureException).mock.calls)).not.toContain('secret');
  });
});
