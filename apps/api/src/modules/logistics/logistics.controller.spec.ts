import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';

import { LogisticsController } from './logistics.controller';
import { LogisticsService } from './logistics.service';

describe('LogisticsController vendor access', () => {
  const prisma = {
    order: { count: jest.fn() },
    shipment: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };
  const vendor = { id: 'user-1', email: 'vendor@test.ng', role: UserRole.VENDOR };
  let controller: LogisticsController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [LogisticsController],
      providers: [LogisticsService, { provide: PrismaService, useValue: prisma }],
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
});
