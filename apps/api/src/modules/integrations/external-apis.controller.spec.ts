import * as crypto from 'crypto';

import { HttpService } from '@nestjs/axios';
import { CanActivate, ExecutionContext, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { of, throwError } from 'rxjs';
import request from 'supertest';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';

import { ExternalApisController } from './external-apis.controller';
import { IntegrationsService } from './integrations.service';
import { RefundsService } from './refunds.service';

describe('Paystack payments', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  const orderId = '0b1f2f2e-7a3b-4f0e-9d53-2f6b0b7f3a11';
  const secret = 'sk_test_example';
  const prisma = {
    order: { findFirst: jest.fn(), updateMany: jest.fn() },
    payment: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
    orderEvent: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  const http = { request: jest.fn() };
  const user = { id: 'buyer-1', email: 'token@b.test', role: UserRole.BUYER as UserRole };
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: typeof user }>().user = user;
      return true;
    },
  };
  const order = { status: 'CONFIRMED', totalAmount: 900, currency: 'NGN', buyer: { email: 'buyer@b.test' }, payments: [] };
  const savedKey = process.env.PAYSTACK_SECRET_KEY;
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ExternalApisController],
      providers: [
        IntegrationsService,
        RefundsService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notifications },
        { provide: HttpService, useValue: http },
        { provide: APP_GUARD, useValue: signIn },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.PAYSTACK_SECRET_KEY = secret;
    user.role = UserRole.BUYER;
    prisma.order.findFirst.mockResolvedValue(order);
    prisma.$transaction.mockImplementation((work: (tx: typeof prisma) => unknown) => work(prisma));
    prisma.payment.create.mockResolvedValue({ id: 'pay-1' });
    http.request.mockReturnValue(of({ data: { data: { authorization_url: 'https://checkout.paystack.com/x' } } }));
  });

  afterAll(async () => {
    if (savedKey === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = savedKey;
    await app.close();
  });

  describe('starting a payment', () => {
    const start = (body: object) => request(app.getHttpServer()).post('/integration/initiate-payment').send(body);

    it("should charge the order's amount to its buyer", async () => {
      const reply = await start({ orderId, paymentMethod: 'card' }).expect(201);

      expect(prisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: orderId, buyerId: 'buyer-1' } }));
      expect(http.request).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ amount: 90_000, currency: 'NGN', email: 'buyer@b.test', channels: ['card'], callback_url: expect.stringContaining(`/dashboard/orders/${orderId}/pay`) }),
        }),
      );
      const { reference } = http.request.mock.calls[0][0].data;
      expect(prisma.payment.create).toHaveBeenCalledWith({
        data: { orderId, externalReference: reference, amount: 900, currency: 'NGN', gateway: 'PAYSTACK' },
      });
      expect(reply.body).toEqual({ authorizationUrl: 'https://checkout.paystack.com/x', reference });
    });

    it.each(['amount', 'currency', 'email', 'provider'])('should refuse %s from the browser', async (field) => {
      await start({ orderId, [field]: 1 }).expect(400);
      expect(http.request).not.toHaveBeenCalled();
    });

    it("should not find another buyer's order", async () => {
      prisma.order.findFirst.mockResolvedValue(null);
      await start({ orderId }).expect(404);
      expect(http.request).not.toHaveBeenCalled();
    });

    it.each([UserRole.VENDOR, UserRole.ADMIN, UserRole.AGENT])('should refuse a %s', async (role) => {
      user.role = role;
      await start({ orderId }).expect(403);
    });

    it.each([
      ['paid', { payments: [{ status: 'PENDING' }, { status: 'PAID' }] }],
      ['cancelled', { status: 'CANCELLED' }],
      ['in fulfilment', { status: 'IN_FULFILMENT' }],
    ])('should refuse an order that is %s', async (_name, change) => {
      prisma.order.findFirst.mockResolvedValue({ ...order, ...change });
      await start({ orderId }).expect(400);
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    describe('when a checkout is already open', () => {
      const url = 'https://checkout.paystack.com/open';
      const opened = (minutesAgo: number, gatewayMetadata: object | null = { authorizationUrl: url }) => ({
        ...order,
        payments: [
          { status: 'PENDING', externalReference: 'amana-open', gatewayMetadata, createdAt: new Date(Date.now() - minutesAgo * 60_000) },
        ],
      });

      it('should continue it, so that the order cannot be paid twice', async () => {
        prisma.order.findFirst.mockResolvedValue(opened(10));
        const reply = await start({ orderId }).expect(201);
        expect(reply.body).toEqual({ authorizationUrl: url, reference: 'amana-open' });
        expect(prisma.payment.create).not.toHaveBeenCalled();
        expect(http.request).not.toHaveBeenCalled();
      });

      it.each([
        ['is more than an hour old', opened(61)],
        ['never reached Paystack', opened(10, null)],
      ])('should start a new one when it %s', async (_name, found) => {
        prisma.order.findFirst.mockResolvedValue(found);
        await start({ orderId }).expect(201);
        expect(prisma.payment.create).toHaveBeenCalled();
      });
    });

    it('should mark the payment as failed when Paystack cannot start it', async () => {
      http.request.mockReturnValue(throwError(() => new Error('down')));
      await start({ orderId }).expect(502);
      expect(prisma.payment.update).toHaveBeenCalledWith({ where: { id: 'pay-1' }, data: { status: 'FAILED' } });
    });

    it('should not start one without a Paystack key', async () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      await start({ orderId }).expect(503);
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });
  });

  describe('confirming a payment', () => {
    const charge = { id: 302961, reference: 'amana-1', amount: 90_000, currency: 'NGN', channel: 'card', paid_at: '2027-01-02T10:00:00Z' };
    // Spaced in a way that JSON.stringify would not reproduce
    const text = (data: object, event = 'charge.success') => `{ "event": "${event}",  "data": ${JSON.stringify(data)} }`;
    const sign = (body: string, key = secret) => crypto.createHmac('sha512', key).update(body).digest('hex');
    const send = (body: string, signature?: string) => {
      const call = request(app.getHttpServer()).post('/integration/webhook/paystack').set('Content-Type', 'application/json');
      return (signature === undefined ? call : call.set('x-paystack-signature', signature)).send(body);
    };

    beforeEach(() => {
      prisma.payment.findUnique.mockResolvedValue({ id: 'pay-1', orderId, amount: 900, currency: 'NGN' });
      prisma.payment.updateMany.mockResolvedValue({ count: 1 });
      prisma.order.updateMany.mockResolvedValue({ count: 1 });
    });

    it('should be open to Paystack, which cannot sign in', () => {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, ExternalApisController.prototype.handlePaystackWebhook)).toBe(true);
    });

    it('should save a signed confirmation', async () => {
      const body = text(charge);
      const reply = await send(body, sign(body)).expect(200);

      expect(reply.body).toEqual({ status: 'success' });
      expect(prisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay-1', status: { in: ['PENDING', 'FAILED'] } },
        data: { status: 'PAID', gatewayMetadata: { transactionId: '302961', channel: 'card', paidAt: charge.paid_at } },
      });
    });

    it('should move a waiting order to Paid', async () => {
      const body = text(charge);
      await send(body, sign(body)).expect(200);

      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: orderId, status: { in: ['CONFIRMED', 'PENDING_PAYMENT'] } },
        data: { status: 'PAID' },
      });
      expect(prisma.orderEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ orderId, event: 'ORDER_STATUS_CHANGED_TO_PAID' }),
      });
    });

    it('should keep the money on record when the order was not waiting for it', async () => {
      prisma.order.updateMany.mockResolvedValue({ count: 0 });
      const body = text(charge);
      expect((await send(body, sign(body)).expect(200)).body).toEqual({ status: 'success' });
      expect(prisma.payment.updateMany).toHaveBeenCalled();
      expect(prisma.orderEvent.create).not.toHaveBeenCalled();
    });

    it.each([
      ['no signature', undefined],
      ['an empty signature', ''],
      ['a made-up signature', 'abc'],
      ['a signature made with another key', sign(text(charge), 'sk_test_other')],
      ['the signature of another message', sign(text({ ...charge, amount: 1 }))],
    ])('should refuse a message with %s', async (_name, signature) => {
      await send(text(charge), signature).expect(401);
      expect(prisma.payment.findUnique).not.toHaveBeenCalled();
    });

    it('should refuse every message when no key is set', async () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      await send(text(charge), sign(text(charge), '')).expect(401);
    });

    it('should count a repeated message once', async () => {
      prisma.payment.updateMany.mockResolvedValue({ count: 0 });
      const body = text(charge);
      expect((await send(body, sign(body)).expect(200)).body).toEqual({ status: 'already_processed' });
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      ['a smaller amount', { ...charge, amount: 100 }],
      ['another currency', { ...charge, currency: 'GHS' }],
    ])('should not accept %s as payment', async (_name, data) => {
      const body = text(data);
      expect((await send(body, sign(body)).expect(200)).body).toEqual({ status: 'ignored' });
      expect(prisma.payment.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore other events and payments that are not ours', async () => {
      const other = text({ anything: true }, 'transfer.success');
      expect((await send(other, sign(other)).expect(200)).body).toEqual({ status: 'ignored' });

      prisma.payment.findUnique.mockResolvedValue(null);
      const body = text(charge);
      expect((await send(body, sign(body)).expect(200)).body).toEqual({ status: 'ignored' });
    });

    it('should only hear about refunds from Paystack', async () => {
      const body = text({ transaction_reference: 'amana-1' }, 'refund.processed');
      await send(body, 'abc').expect(401);
      expect(prisma.payment.findUnique).not.toHaveBeenCalled();

      prisma.payment.findUnique.mockResolvedValue({ refunds: [{ id: 'ref-1', status: 'PROCESSED' }] });
      expect((await send(body, sign(body)).expect(200)).body).toEqual({ status: 'already_processed' });
    });

    it('should let Paystack try again when saving fails', async () => {
      prisma.payment.updateMany.mockRejectedValue(new Error('database down'));
      const body = text(charge);
      await send(body, sign(body)).expect(500);
    });
  });

  describe('looking for payments whose message never arrived', () => {
    const answer = (reference: string, status = 'success', amount = 90_000) =>
      of({ data: { status: true, data: { id: 1, status, reference, amount, currency: 'NGN', channel: 'card', paid_at: null } } });
    const look = () => app.get(IntegrationsService).findLostPayments();

    beforeEach(() => {
      prisma.payment.findMany.mockResolvedValue([{ externalReference: 'amana-1' }]);
      prisma.payment.findUnique.mockResolvedValue({ id: 'pay-1', orderId, amount: 900, currency: 'NGN' });
      prisma.payment.updateMany.mockResolvedValue({ count: 1 });
      prisma.order.updateMany.mockResolvedValue({ count: 1 });
    });

    it('should record one that Paystack says was paid', async () => {
      http.request.mockReturnValue(answer('amana-1'));
      await look();

      expect(http.request).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://api.paystack.co/transaction/verify/amana-1',
          method: 'GET',
          headers: { Authorization: `Bearer ${secret}` },
        }),
      );
      expect(prisma.payment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PAID' }) }));
      expect(prisma.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'PAID' } }));
    });

    it('should only ask about waiting payments from the last week, but not the last minutes', async () => {
      prisma.payment.findMany.mockResolvedValue([]);
      await look();

      const { where } = prisma.payment.findMany.mock.calls[0][0];
      expect(where).toMatchObject({ status: 'PENDING', gateway: 'PAYSTACK' });
      const minutesAgo = (date: Date) => Math.round((Date.now() - date.getTime()) / 60_000);
      expect(minutesAgo(where.createdAt.lte)).toBe(5);
      expect(minutesAgo(where.createdAt.gte)).toBe(7 * 24 * 60);
    });

    it.each(['abandoned', 'failed', 'ongoing', 'pending', 'reversed'])('should leave one that is %s', async (status) => {
      http.request.mockReturnValue(answer('amana-1', status));
      await look();
      expect(prisma.payment.updateMany).not.toHaveBeenCalled();
    });

    it('should not accept another amount', async () => {
      http.request.mockReturnValue(answer('amana-1', 'success', 100));
      await look();
      expect(prisma.payment.updateMany).not.toHaveBeenCalled();
    });

    it('should go on to the next one when a check fails', async () => {
      prisma.payment.findMany.mockResolvedValue([{ externalReference: 'amana-0' }, { externalReference: 'amana-1' }]);
      http.request.mockReturnValueOnce(throwError(() => new Error('no answer'))).mockReturnValueOnce(answer('amana-1'));
      await look();
      expect(prisma.payment.updateMany).toHaveBeenCalledTimes(1);
    });

    it('should do nothing without a Paystack key', async () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      await look();
      expect(prisma.payment.findMany).not.toHaveBeenCalled();
    });
  });
});
