import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ShipmentStatus, UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

import { LogisticsController } from './logistics.controller';
import { LogisticsService } from './logistics.service';

describe('LogisticsController vendor access', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  const prisma = {
    order: { count: jest.fn(), findUnique: jest.fn() },
    shipment: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    shipmentEvent: { create: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const vendor = { id: 'user-1', email: 'vendor@test.ng', role: UserRole.VENDOR };
  let controller: LogisticsController;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
    prisma.order.findUnique.mockResolvedValue({ status: 'PAID' });
    prisma.shipment.findUniqueOrThrow.mockResolvedValue({ order: { status: 'PAID' } });
    const moduleRef = await Test.createTestingModule({
      controllers: [LogisticsController],
      providers: [LogisticsService, { provide: PrismaService, useValue: prisma }, { provide: NotificationsService, useValue: notifications }],
    }).compile();
    controller = moduleRef.get(LogisticsController);
  });

  it("should not let a vendor create a shipment for another vendor's order", async () => {
    prisma.order.count.mockResolvedValue(0);

    await expect(
      controller.createShipment({ orderId: 'ord-1', vendorId: 'vendor-1', deliveryAddress: 'Lagos' }, vendor),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.shipment.create).not.toHaveBeenCalled();
  });

  it.each(['CONFIRMED', 'PENDING_PAYMENT', 'CANCELLED'])('should not start delivery of a %s order, even for staff', async (status) => {
    prisma.order.findUnique.mockResolvedValue({ status });
    const staff = { ...vendor, role: UserRole.ADMIN };

    await expect(
      controller.createShipment({ orderId: 'ord-1', vendorId: 'vendor-1', deliveryAddress: 'Lagos' }, staff),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.shipment.create).not.toHaveBeenCalled();
  });

  it('should not send out or deliver a shipment before payment, but let it be marked as failed', async () => {
    prisma.shipment.findUnique.mockResolvedValue({ id: 's-1', vendor: { userId: 'user-1' } });
    prisma.shipment.findUniqueOrThrow.mockResolvedValue({ order: { status: 'PENDING_PAYMENT' } });
    prisma.shipment.updateMany.mockResolvedValue({ count: 1 });

    await expect(controller.updateShipmentStatus('s-1', ShipmentStatus.IN_TRANSIT, vendor)).rejects.toThrow('not paid');
    await expect(controller.updateShipment('s-1', { status: ShipmentStatus.DELIVERED }, vendor)).rejects.toThrow('not paid');
    expect(prisma.shipment.updateMany).not.toHaveBeenCalled();

    await controller.updateShipmentStatus('s-1', ShipmentStatus.FAILED, vendor);
    expect(prisma.shipment.updateMany).toHaveBeenCalledTimes(1);
  });

  it('should let the owner update tracking but not verify delivery', async () => {
    prisma.shipment.findUnique.mockResolvedValue({ id: 's-1', vendor: { userId: 'user-1' } });

    await controller.updateShipment('s-1', { trackingRef: 'T1' }, vendor);
    expect(prisma.shipment.update).toHaveBeenCalledTimes(1);

    await expect(controller.updateShipment('s-1', { verifiedAt: new Date() }, vendor)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.shipment.update).toHaveBeenCalledTimes(1);
  });

  it("should hide another vendor's shipment", async () => {
    prisma.shipment.findUnique.mockResolvedValue({ id: 's-1', vendor: { userId: 'user-2' } });

    await expect(controller.updateShipment('s-1', { trackingRef: 'T1' }, vendor)).rejects.toThrow(NotFoundException);
  });

  it('should list only the shipments of the buyer', async () => {
    await controller.findAllShipments({ id: 'user-1', email: 'buyer@test.ng', role: UserRole.BUYER });

    expect(prisma.shipment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ order: { buyerId: 'user-1' } }) }),
    );
  });

  it('should save each status change with the person who made it', async () => {
    prisma.order.count.mockResolvedValue(1);
    prisma.shipment.findUnique.mockResolvedValue({ id: 's-1', vendor: { userId: 'user-1' } });
    prisma.shipment.updateMany.mockResolvedValue({ count: 1 });

    await controller.createShipment({ orderId: 'ord-1', vendorId: 'vendor-1', deliveryAddress: 'Lagos' }, vendor);
    await controller.updateShipmentStatus('s-1', ShipmentStatus.IN_TRANSIT, vendor);
    await controller.updateShipment('s-1', { status: ShipmentStatus.FAILED }, vendor);

    expect(prisma.shipment.create.mock.calls[0][0].data.events).toEqual({
      create: { status: 'PENDING_PICKUP', actorId: 'user-1' },
    });
    expect(prisma.shipmentEvent.create.mock.calls.map(([call]) => call.data)).toEqual([
      { shipmentId: 's-1', status: 'IN_TRANSIT', actorId: 'user-1' },
      { shipmentId: 's-1', status: 'FAILED', actorId: 'user-1' },
    ]);
  });

  it('should not add to the history when the status stays the same', async () => {
    prisma.shipment.findUnique.mockResolvedValue({ id: 's-1', vendor: { userId: 'user-1' } });
    prisma.shipment.updateMany.mockResolvedValue({ count: 0 });

    await controller.updateShipmentStatus('s-1', ShipmentStatus.IN_TRANSIT, vendor);
    await controller.updateShipment('s-1', { trackingRef: 'T1' }, vendor);

    expect(prisma.shipmentEvent.create).not.toHaveBeenCalled();
  });
});
