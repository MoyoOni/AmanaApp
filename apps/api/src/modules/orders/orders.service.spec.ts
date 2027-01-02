import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { IntegrationsService } from '../integrations/integrations.service';
import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrderStatus, QuoteStatus, RequestStatus } from '@prisma/client';

describe('OrdersService', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  let ordersService: OrdersService;
  const tx = {
    request: { updateMany: jest.fn(), update: jest.fn() },
    quote: { updateMany: jest.fn() },
    order: { create: jest.fn(), updateMany: jest.fn() },
    orderEvent: { create: jest.fn() },
  };
  const integrations = { checkPendingPayments: jest.fn() };
  const prisma = {
    quote: { findFirst: jest.fn() },
    order: { findUnique: jest.fn(), findFirst: jest.fn() },
    orderEvent: { create: jest.fn() },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notifications },
        { provide: IntegrationsService, useValue: integrations },
      ],
    }).compile();

    ordersService = moduleRef.get(OrdersService);
  });

  describe('createFromQuote', () => {
    const quote = {
      id: 'quote-id',
      requestId: 'request-id',
      vendorId: 'vendor-id',
      totalAmount: 1000,
      currency: 'NGN',
    };

    beforeEach(() => {
      prisma.quote.findFirst.mockResolvedValue(quote);
      tx.request.updateMany.mockResolvedValue({ count: 1 });
      tx.quote.updateMany.mockResolvedValue({ count: 1 });
      tx.order.create.mockResolvedValue({ id: 'order-id' });
    });

    it('should approve the quote and request and create the order', async () => {
      await expect(ordersService.createFromQuote('quote-id', 'buyer-id')).resolves.toEqual({ id: 'order-id' });

      expect(tx.request.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: RequestStatus.APPROVED } }),
      );
      expect(tx.quote.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'quote-id',
          status: QuoteStatus.SENT,
          sharedAt: { not: null },
          totalAmount: 1000,
          vendor: { status: { notIn: ['SUSPENDED', 'DEACTIVATED'] } },
        }),
        data: { status: QuoteStatus.APPROVED },
      });
      expect(tx.order.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            requestId: 'request-id',
            quoteId: 'quote-id',
            buyerId: 'buyer-id',
            totalAmount: 1000,
            currency: 'NGN',
            status: OrderStatus.CONFIRMED,
          },
        }),
      );
    });

    it("should not find a quote on another buyer's request", async () => {
      prisma.quote.findFirst.mockResolvedValue(null);

      await expect(ordersService.createFromQuote('quote-id', 'other-buyer')).rejects.toThrow(NotFoundException);
      expect(prisma.quote.findFirst).toHaveBeenCalledWith({
        where: { id: 'quote-id', request: { buyerId: 'other-buyer' } },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should refuse when the request is already decided', async () => {
      tx.request.updateMany.mockResolvedValue({ count: 0 });

      await expect(ordersService.createFromQuote('quote-id', 'buyer-id')).rejects.toThrow(BadRequestException);
      expect(tx.order.create).not.toHaveBeenCalled();
    });

    it('should refuse when the quote is expired, changed, not sent or from a blocked vendor', async () => {
      tx.quote.updateMany.mockResolvedValue({ count: 0 });

      await expect(ordersService.createFromQuote('quote-id', 'buyer-id')).rejects.toThrow(BadRequestException);
      expect(tx.order.create).not.toHaveBeenCalled();
    });
  });

  describe('cancelForBuyer', () => {
    beforeEach(() => {
      prisma.order.findFirst.mockResolvedValue({ status: OrderStatus.CONFIRMED, requestId: 'request-id' });
      tx.order.updateMany.mockResolvedValue({ count: 1 });
    });

    it('should cancel an unpaid order and its request, after asking Paystack', async () => {
      integrations.checkPendingPayments.mockImplementationOnce(async () => expect(tx.order.updateMany).not.toHaveBeenCalled());
      await ordersService.cancelForBuyer('ord-1', 'buyer-id');

      expect(integrations.checkPendingPayments).toHaveBeenCalledWith({ orderId: 'ord-1' });
      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'ord-1', status: { in: ['CONFIRMED', 'PENDING_PAYMENT'] } },
        data: { status: 'CANCELLED' },
      });
      expect(tx.request.update).toHaveBeenCalledWith({ where: { id: 'request-id' }, data: { status: 'CANCELLED' } });
      expect(tx.orderEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'buyer-id', event: 'ORDER_STATUS_CHANGED_TO_CANCELLED' }),
      });
    });

    it('should refuse once the order is paid', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });

      await expect(ordersService.cancelForBuyer('ord-1', 'buyer-id')).rejects.toThrow(BadRequestException);
      expect(tx.request.update).not.toHaveBeenCalled();
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });

    it("should not find another buyer's order", async () => {
      prisma.order.findFirst.mockResolvedValue(null);

      await expect(ordersService.cancelForBuyer('ord-1', 'other-buyer')).rejects.toThrow(NotFoundException);
      expect(prisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ord-1', buyerId: 'other-buyer' } }));
      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('trackFulfillment', () => {
    it.each([OrderStatus.CONFIRMED, OrderStatus.PENDING_PAYMENT])('should refuse progress on a %s order', async (status) => {
      prisma.order.findUnique.mockResolvedValue({ id: 'ord-1', status });

      await expect(ordersService.trackFulfillment('ord-1', { stage: 'packed', status: 'done' })).rejects.toThrow('not paid');
      expect(prisma.orderEvent.create).not.toHaveBeenCalled();
    });
  });
});
