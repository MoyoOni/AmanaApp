import { Logger } from '@nestjs/common';
import { AxiosError, type AxiosResponse } from 'axios';

import type { PrismaService } from '../../db/prisma.service';

import type { NotificationsService } from '../notifications/notifications.service';
import type { IntegrationsService } from './integrations.service';
import { RefundsService } from './refunds.service';

const HOUR = 60 * 60 * 1000;

describe('RefundsService', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    payment: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    refund: { create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn(), findUniqueOrThrow: jest.fn() },
    order: { findUniqueOrThrow: jest.fn(), updateMany: jest.fn() },
    request: { update: jest.fn() },
    orderEvent: { create: jest.fn() },
    auditLog: { create: jest.fn() },
  };
  const call = jest.fn();
  const tellAboutOrder = jest.fn();
  const service = new RefundsService(
    prisma as unknown as PrismaService,
    { makeExternalApiCall: call } as unknown as IntegrationsService,
    { tellAboutOrder } as unknown as NotificationsService,
  );
  const savedKey = process.env.PAYSTACK_SECRET_KEY;
  const payment = {
    id: 'pay-1', orderId: 'ord-1', amount: 1000, currency: 'NGN', status: 'PAID', gateway: 'PAYSTACK',
    externalReference: 'amana-1', refunds: [] as { amount: number; status: string }[], order: { payout: null, disputes: [] as object[] },
  };
  const refund = (amount: number, paymentId = 'pay-1') =>
    service.requestRefund({ paymentId, amount, reason: 'Out of stock' }, 'finance-1');
  const answer = (status: string) => call.mockResolvedValue({ status: true, data: { id: 77, status } });
  const httpError = (status?: number) => {
    const response = status === undefined ? undefined : ({ status } as AxiosResponse);
    return new AxiosError('down', undefined, undefined, undefined, response);
  };
  // What the order's payments look like once the new refund is saved
  const after = (...refunds: { amount: number; status: string }[]) =>
    prisma.payment.findMany.mockResolvedValue([{ id: 'pay-1', amount: 1000, refunds }]);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_example';
    prisma.$transaction.mockImplementation((work: (tx: typeof prisma) => unknown) => work(prisma));
    prisma.payment.findUnique.mockResolvedValue({ orderId: 'ord-1' });
    prisma.payment.findUniqueOrThrow.mockResolvedValue(payment);
    prisma.refund.create.mockResolvedValue({ id: 'ref-1' });
    prisma.refund.updateMany.mockResolvedValue({ count: 1 });
    prisma.refund.findUniqueOrThrow.mockResolvedValue({ requestedById: 'finance-1', payment: { id: 'pay-1', orderId: 'ord-1' } });
    prisma.order.findUniqueOrThrow.mockResolvedValue({ status: 'PAID', requestId: 'req-1' });
    prisma.order.updateMany.mockResolvedValue({ count: 1 });
  });

  afterAll(() => {
    if (savedKey === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = savedKey;
  });

  describe('asking for a refund', () => {
    it('should wait until an open dispute on the order is settled', async () => {
      prisma.payment.findUniqueOrThrow.mockResolvedValue({ ...payment, order: { payout: null, disputes: [{ id: 'dis-1' }] } });
      await expect(refund(300)).rejects.toThrow('Settle the dispute');
      expect(call).not.toHaveBeenCalled();
    });

    it('should save it before asking Paystack, and ask in kobo', async () => {
      answer('pending');
      after({ amount: 300, status: 'PENDING' });
      call.mockImplementation(() => {
        expect(prisma.refund.create).toHaveBeenCalledWith({
          data: { paymentId: 'pay-1', amount: 300, reason: 'Out of stock', requestedById: 'finance-1' },
        });
        return Promise.resolve({ data: { id: 77, status: 'pending' } });
      });

      await expect(refund(300)).resolves.toEqual({ status: 'PENDING', isReceived: true });
      expect(call).toHaveBeenCalledWith(
        'https://api.paystack.co/refund',
        { method: 'POST', data: { transaction: 'amana-1', amount: 30_000, merchant_note: 'Out of stock' } },
        'sk_test_example',
      );
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'finance-1', action: 'REFUND_INITIATED', metadata: { refundId: 'ref-1', amount: 300, reason: 'Out of stock' } }),
      });
    });

    it('should leave the order and payment as they are after a partial refund', async () => {
      answer('processed');
      after({ amount: 300, status: 'PROCESSED' });
      await expect(refund(300)).resolves.toEqual({ status: 'PROCESSED', isReceived: true });
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
      expect(prisma.payment.update).not.toHaveBeenCalled();
    });

    it('should cancel an undelivered order as soon as Paystack accepts a full refund', async () => {
      answer('pending');
      after({ amount: 1000, status: 'PENDING' });
      await refund(1000);
      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'ord-1', status: { in: ['CONFIRMED', 'PENDING_PAYMENT', 'PAID', 'IN_FULFILMENT'] } },
        data: { status: 'CANCELLED' },
      });
      expect(prisma.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'CANCELLED' } });
      expect(prisma.orderEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'finance-1', event: 'ORDER_STATUS_CHANGED_TO_CANCELLED' }),
      });
      // The buyer does not have the money yet
      expect(prisma.payment.update).not.toHaveBeenCalled();
    });

    it('should mark the payment as refunded once all of it has gone back', async () => {
      answer('processed');
      after({ amount: 400, status: 'PROCESSED' }, { amount: 600, status: 'PROCESSED' });
      await refund(600);
      expect(prisma.payment.update).toHaveBeenCalledWith({ where: { id: 'pay-1' }, data: { status: 'REFUNDED' } });
      expect(prisma.order.updateMany).toHaveBeenCalled();
    });

    describe('after delivery', () => {
      beforeEach(() => {
        prisma.order.findUniqueOrThrow.mockResolvedValue({ status: 'DELIVERED', requestId: 'req-1' });
        prisma.order.updateMany.mockImplementation(({ where }: { where: { status: { in: string[] } } }) =>
          Promise.resolve({ count: where.status.in.includes('DELIVERED') ? 1 : 0 }),
        );
      });

      it('should mark the order as Refunded once the buyer has all the money back', async () => {
        answer('processed');
        after({ amount: 1000, status: 'PROCESSED' });
        await refund(1000);
        expect(prisma.order.updateMany).toHaveBeenLastCalledWith({
          where: { id: 'ord-1', status: { in: ['DELIVERED'] } },
          data: { status: 'REFUNDED' },
        });
        expect(prisma.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'CLOSED' } });
        expect(prisma.orderEvent.create).toHaveBeenCalledTimes(1);
        expect(prisma.orderEvent.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ event: 'ORDER_STATUS_CHANGED_TO_REFUNDED' }),
        });
      });

      it('should leave it Delivered while the refund can still fail', async () => {
        answer('pending');
        after({ amount: 1000, status: 'PENDING' });
        await refund(1000);
        expect(prisma.orderEvent.create).not.toHaveBeenCalled();
      });
    });

    it('should keep the order when only a second, mistaken payment is refunded', async () => {
      answer('processed');
      prisma.payment.findMany.mockResolvedValue([
        { id: 'pay-1', amount: 1000, refunds: [{ amount: 1000, status: 'PROCESSED' }] },
        { id: 'pay-2', amount: 1000, refunds: [] },
      ]);
      await refund(1000);
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
      expect(prisma.payment.update).toHaveBeenCalledWith({ where: { id: 'pay-1' }, data: { status: 'REFUNDED' } });
    });

    it.each([
      ['more than was paid', {}, 1001, 'No more than 1000 NGN'],
      ['more than is left', { refunds: [{ amount: 600, status: 'PROCESSED' }] }, 401, 'No more than 400 NGN'],
      ['a payment with a refund in progress', { refunds: [{ amount: 1, status: 'PENDING' }] }, 1, 'not finished yet'],
      ['a payment that went to the vendor', { status: 'SETTLED' }, 1, 'vendor has been paid'],
      ['an order with a payout', { order: { disputes: [], payout: { id: 'out-1' } } }, 1, 'vendor has been paid'],
      ['money that never arrived', { status: 'PENDING' }, 1, 'no money to refund'],
      ['a payment that is already refunded', { status: 'REFUNDED' }, 1, 'no money to refund'],
      ['a payment from elsewhere', { gateway: 'BANK' }, 1, 'not made through Paystack'],
    ])('should refuse %s', async (_name, change, amount, reason) => {
      prisma.payment.findUniqueOrThrow.mockResolvedValue({ ...payment, ...change });
      await expect(refund(amount)).rejects.toThrow(reason);
      expect(prisma.refund.create).not.toHaveBeenCalled();
      expect(call).not.toHaveBeenCalled();
    });

    it('should not count a failed refund', async () => {
      prisma.payment.findUniqueOrThrow.mockResolvedValue({ ...payment, refunds: [{ amount: 1000, status: 'FAILED' }] });
      answer('pending');
      after({ amount: 1000, status: 'FAILED' }, { amount: 1000, status: 'PENDING' });
      await expect(refund(1000)).resolves.toMatchObject({ status: 'PENDING' });
    });

    it('should record a refusal and change nothing else', async () => {
      call.mockRejectedValue(httpError(400));
      await expect(refund(1000)).rejects.toThrow('no money was sent back');
      expect(prisma.refund.update).toHaveBeenCalledWith({ where: { id: 'ref-1' }, data: { status: 'FAILED' } });
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      ['no answer', () => call.mockRejectedValue(httpError())],
      ['a server error', () => call.mockRejectedValue(httpError(502))],
      ['an answer we cannot read', () => call.mockResolvedValue({ hello: 1 })],
    ])('should stay open after %s, because the money may have moved', async (_name, arrange) => {
      arrange();
      await expect(refund(1000)).resolves.toEqual({ status: 'PENDING', isReceived: false });
      expect(prisma.refund.update).not.toHaveBeenCalled();
      expect(prisma.order.updateMany).not.toHaveBeenCalled();
    });

    it('should not save one without a Paystack key', async () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      await expect(refund(1)).rejects.toThrow('not available');
      expect(prisma.refund.create).not.toHaveBeenCalled();
    });
  });

  describe('checking a refund', () => {
    const open = (change: object = {}, age = 2 * HOUR) =>
      prisma.refund.findUnique.mockResolvedValue({
        id: 'ref-1', amount: 300, status: 'PENDING', externalId: null, createdAt: new Date(Date.now() - age),
        payment: { gatewayMetadata: { transactionId: '55' }, refunds: [{ externalId: null }, { externalId: '70' }] },
        ...change,
      });
    const listed = (...data: object[]) => call.mockResolvedValue({ data });
    const entry = { id: 77, transaction: 55, amount: 30_000, status: 'processed' };

    beforeEach(() => after({ amount: 300, status: 'PROCESSED' }));

    it('should ask Paystack for one it knows', async () => {
      open({ externalId: '77' });
      answer('processed');
      await expect(service.checkRefund('ref-1')).resolves.toEqual({ status: 'PROCESSED', isReceived: true });
      expect(call).toHaveBeenCalledWith('https://api.paystack.co/refund/77', { method: 'GET' }, 'sk_test_example');
    });

    it('should record one that failed later', async () => {
      open({ externalId: '77' });
      answer('failed');
      await expect(service.checkRefund('ref-1')).resolves.toMatchObject({ status: 'FAILED' });
      expect(prisma.refund.updateMany).toHaveBeenCalledWith({ where: { id: 'ref-1', status: 'PENDING' }, data: { externalId: '77', status: 'FAILED' } });
    });

    it.each(['processing', 'needs-attention'])('should keep one open while it is %s', async (status) => {
      open({ externalId: '77' });
      answer(status);
      await expect(service.checkRefund('ref-1')).resolves.toMatchObject({ status: 'PENDING' });
    });

    it('should find one whose answer was lost', async () => {
      open();
      listed({ ...entry, id: 1, transaction: 54 }, { ...entry, id: 70 }, entry);
      await expect(service.checkRefund('ref-1')).resolves.toEqual({ status: 'PROCESSED', isReceived: true });
      expect(prisma.refund.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { externalId: '77', status: 'PROCESSED' } }));
    });

    it('should fail one that Paystack never received', async () => {
      open();
      listed({ ...entry, transaction: 54 });
      await expect(service.checkRefund('ref-1')).resolves.toEqual({ status: 'FAILED', isReceived: false });
    });

    it.each([
      ['it is recent', () => { open({}, HOUR / 2); listed(); }],
      ['another refund of the payment is listed', () => { open(); listed({ ...entry, amount: 1 }); }],
      ['the list may be cut short', () => { open(); listed(...Array.from({ length: 100 }, (_, id) => ({ ...entry, id, transaction: 1 }))); }],
      ['we do not know the transaction', () => open({ payment: { gatewayMetadata: null, refunds: [] } })],
    ])('should not fail a missing one when %s', async (_name, arrange) => {
      arrange();
      await expect(service.checkRefund('ref-1')).resolves.toEqual({ status: 'PENDING', isReceived: false });
      expect(prisma.refund.updateMany).not.toHaveBeenCalled();
    });

    it('should change nothing when Paystack cannot be reached', async () => {
      open();
      call.mockRejectedValue(httpError());
      await expect(service.checkRefund('ref-1')).rejects.toThrow('could not be reached');
      expect(prisma.refund.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('messages from Paystack', () => {
    const message = { event: 'refund.processed', data: { transaction_reference: 'amana-1', status: 'processed' } };

    it('should tell refund messages from others', () => {
      expect([message, { event: 'charge.success' }, null].map((value) => service.isAboutRefund(value))).toEqual([true, false, false]);
    });

    it.each([
      ['reference', message],
      ['nested reference', { event: 'refund.failed', data: { transaction: { reference: 'amana-1' } } }],
    ])('should check the open refund of the payment by its %s', async (_name, body) => {
      prisma.payment.findUnique.mockResolvedValue({ refunds: [{ id: 'ref-0', status: 'FAILED' }, { id: 'ref-1', status: 'PENDING' }] });
      const check = jest.spyOn(service, 'checkRefund').mockResolvedValue({ status: 'PROCESSED', isReceived: true });
      await expect(service.handlePaystackMessage(body)).resolves.toEqual({ status: 'success' });
      expect(prisma.payment.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { externalReference: 'amana-1' } }));
      expect(check).toHaveBeenCalledWith('ref-1');
      check.mockRestore();
    });

    it('should do nothing for a refund that is finished, unknown, or made outside Amana', async () => {
      prisma.payment.findUnique.mockResolvedValue({ refunds: [{ id: 'ref-1', status: 'PROCESSED' }] });
      await expect(service.handlePaystackMessage(message)).resolves.toEqual({ status: 'already_processed' });
      for (const found of [null, { refunds: [] }]) {
        prisma.payment.findUnique.mockResolvedValue(found);
        await expect(service.handlePaystackMessage(message)).resolves.toEqual({ status: 'ignored' });
      }
      expect(call).not.toHaveBeenCalled();
    });
  });
});
