import type { HttpService } from '@nestjs/axios';
import { Logger } from '@nestjs/common';
import { of, throwError } from 'rxjs';

import type { PrismaService } from '../../db/prisma.service';

import { MessageSender } from './message-sender.service';

describe('MessageSender', () => {
  const notification = { findMany: jest.fn(), updateMany: jest.fn(), update: jest.fn() };
  const http = { request: jest.fn() };
  const sender = new MessageSender({ notification } as unknown as PrismaService, http as unknown as HttpService);
  const row = {
    id: 'n-1', channel: 'EMAIL', attempts: 0,
    payload: { title: 'Order AM-1 has been paid', body: 'You can start work now.', href: '/vendor/orders/1' },
    user: { email: 'ada@test.ng', phone: '+2348012345678' },
  };
  const KEYS = {
    RESEND_API_KEY: 're_secret', EMAIL_FROM: 'Amana <updates@amana.test>', TERMII_API_KEY: 'tl_secret',
    TERMII_BASE_URL: 'https://x.termii.test/', TERMII_SENDER_ID: 'Amana', ALLOWED_ORIGINS: 'https://app.amana.test',
  };
  const saved = { ...process.env };
  let logError: jest.SpyInstance;

  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(process.env, KEYS);
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    notification.findMany.mockResolvedValue([row]);
    notification.updateMany.mockResolvedValue({ count: 1 });
    http.request.mockReturnValue(of({ data: { code: 'ok' } }));
  });

  afterAll(() => {
    process.env = saved;
  });

  it('should email through Resend, with a key that stops a second copy', async () => {
    await sender.sendPending();

    expect(http.request).toHaveBeenCalledWith({
      method: 'POST',
      url: 'https://api.resend.com/emails',
      headers: { Authorization: 'Bearer re_secret', 'User-Agent': 'amana-api/1.0', 'Idempotency-Key': 'n-1' },
      data: {
        from: KEYS.EMAIL_FROM,
        to: 'ada@test.ng',
        subject: 'Order AM-1 has been paid',
        text: expect.stringContaining('https://app.amana.test/vendor/orders/1'),
      },
    });
    expect(notification.update).toHaveBeenCalledWith({ where: { id: 'n-1' }, data: { status: 'SENT', sentAt: expect.any(Date) } });
  });

  it('should text through the Termii route that reaches Do Not Disturb numbers', async () => {
    notification.findMany.mockResolvedValue([{ ...row, channel: 'SMS' }]);
    await sender.sendPending();

    expect(http.request).toHaveBeenCalledWith({
      method: 'POST',
      url: 'https://x.termii.test/api/sms/send',
      data: {
        api_key: 'tl_secret', to: '2348012345678', from: 'Amana', type: 'plain', channel: 'dnd',
        sms: 'Amana: Order AM-1 has been paid. You can start work now.',
      },
    });
  });

  it('should leave a message that another copy of the API is already sending', async () => {
    notification.updateMany.mockResolvedValue({ count: 0 });
    await sender.sendPending();
    expect(http.request).not.toHaveBeenCalled();
  });

  it('should try again later, send the others, and keep keys and addresses out of the log', async () => {
    notification.findMany.mockResolvedValue([row, { ...row, id: 'n-2' }]);
    http.request.mockReturnValueOnce(throwError(() => new Error('down')));
    const before = Date.now();
    await sender.sendPending();

    const { data } = notification.updateMany.mock.calls[0][0];
    expect(data.attempts).toBe(1);
    expect(data.sendAfter.getTime() - before).toBeGreaterThanOrEqual(5 * 60 * 1000);
    expect(notification.update.mock.calls.map(([call]) => [call.where.id, call.data.status])).toEqual([['n-2', 'SENT']]);
    expect(JSON.stringify(logError.mock.calls)).not.toMatch(/secret|ada@/);
  });

  it('should give up after the sixth try', async () => {
    notification.findMany.mockResolvedValue([{ ...row, attempts: 5 }]);
    http.request.mockReturnValue(throwError(() => new Error('down')));
    await sender.sendPending();
    expect(notification.update).toHaveBeenCalledWith({ where: { id: 'n-1' }, data: { status: 'FAILED' } });
  });

  it('should not count an SMS that Termii did not accept', async () => {
    notification.findMany.mockResolvedValue([{ ...row, channel: 'SMS' }]);
    http.request.mockReturnValue(of({ data: { message: 'Insufficient balance' } }));
    await sender.sendPending();
    expect(notification.update).not.toHaveBeenCalled();
  });
});
