import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { OrderStatus, UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { IntegrationsService } from '../integrations/integrations.service';

import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

describe('OrdersController vendor access', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  const prisma = {
    order: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    orderEvent: { create: jest.fn() },
  };
  const vendor = { id: 'user-1', email: 'vendor@test.ng', role: UserRole.VENDOR };
  const admin = { id: 'admin-1', email: 'admin@test.ng', role: UserRole.ADMIN };
  let controller: OrdersController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notifications },
        { provide: IntegrationsService, useValue: {} },
      ],
    }).compile();
    controller = moduleRef.get(OrdersController);
  });

  it('should let a vendor start fulfilment of their own paid order', async () => {
    prisma.order.count.mockResolvedValue(1);
    prisma.order.findUnique.mockResolvedValue({ id: 'ord-1', status: OrderStatus.PAID });

    await controller.updateOrderStatus(vendor, 'ord-1', OrderStatus.IN_FULFILMENT);

    expect(prisma.order.count).toHaveBeenCalledWith({
      where: { id: 'ord-1', quote: { vendor: { userId: 'user-1' } } },
    });
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: OrderStatus.IN_FULFILMENT, request: { update: { status: 'FULFILMENT' } } } }),
    );
  });

  it.each(Object.values(OrderStatus).filter((status) => status !== OrderStatus.IN_FULFILMENT))(
    'should not let a vendor set %s',
    async (status) => {
      prisma.order.count.mockResolvedValue(1);

      await expect(controller.updateOrderStatus(vendor, 'ord-1', status)).rejects.toThrow(ForbiddenException);
      expect(prisma.order.update).not.toHaveBeenCalled();
    },
  );

  it("should not let a vendor change or track another vendor's order", async () => {
    prisma.order.count.mockResolvedValue(0);

    await expect(controller.updateOrderStatus(vendor, 'ord-1', OrderStatus.IN_FULFILMENT)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      controller.trackFulfillmentProgress(vendor, 'ord-1', { stage: 'packed', status: 'done' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.order.update).not.toHaveBeenCalled();
    expect(prisma.orderEvent.create).not.toHaveBeenCalled();
  });

  it.each([
    [OrderStatus.IN_FULFILMENT, OrderStatus.DELIVERED],
    [OrderStatus.DELIVERED, OrderStatus.CLOSED],
  ])('should not let staff skip the checks between %s and %s', async (from, to) => {
    prisma.order.findUnique.mockResolvedValue({ id: 'ord-1', status: from });

    await expect(controller.updateOrderStatus(admin, 'ord-1', to)).rejects.toThrow(BadRequestException);
    expect(prisma.order.update).not.toHaveBeenCalled();
  });

  it.each([
    [UserRole.VENDOR, true],
    [UserRole.BUYER, false],
    [UserRole.ADMIN, false],
  ])('should decide for %s whether buyer email and budget are hidden', async (role, hidden) => {
    const user = { id: 'user-1', email: 'user@test.ng', role };
    prisma.order.findMany.mockResolvedValue([]);
    prisma.order.findUnique.mockResolvedValue({ buyerId: 'user-1', quote: { vendor: { userId: 'user-1' } } });

    await controller.findAllOrders(user);
    await controller.findOneOrder(user, 'ord-1');

    const include = expect.objectContaining({
      request: { omit: { budgetMin: hidden, budgetMax: hidden } },
      buyer: { select: { id: true, name: true, email: !hidden } },
    });
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ include }));
    expect(prisma.order.findUnique).toHaveBeenCalledWith(expect.objectContaining({ include }));
  });

  it('should show buyers only the business name of the vendor', async () => {
    const buyer = { id: 'user-1', email: 'buyer@test.ng', role: UserRole.BUYER };
    prisma.order.findMany.mockResolvedValue([]);
    prisma.order.findUnique.mockResolvedValue({ buyerId: 'user-1', quote: {} });

    await controller.findAllOrders(buyer);
    await controller.findOneOrder(buyer, 'ord-1');

    for (const query of [prisma.order.findMany, prisma.order.findUnique]) {
      expect(query.mock.calls[0][0].include.quote.include.vendor).toEqual({ select: { id: true, legalName: true } });
    }
  });
});
