import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

import { MessagesService } from './messages.service';

describe('MessagesService', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  const prisma = {
    order: { findFirst: jest.fn() },
    $transaction: (run: (client: unknown) => unknown) => run(prisma),
    message: { count: jest.fn(), create: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
  };
  const buyer = { id: 'buyer-1', email: 'buyer@test.ng', role: UserRole.BUYER };
  const staff = { id: 'staff-1', email: 'staff@test.ng', role: UserRole.ADMIN };
  let service: MessagesService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [MessagesService, { provide: PrismaService, useValue: prisma }, { provide: NotificationsService, useValue: notifications }],
    }).compile();
    service = moduleRef.get(MessagesService);
  });

  it("should not open another buyer's conversation", async () => {
    prisma.order.findFirst.mockResolvedValue(null);

    await expect(service.list('ord-1', buyer)).rejects.toThrow(NotFoundException);
    await expect(service.send('ord-1', buyer, 'Hello')).rejects.toThrow(NotFoundException);

    expect(prisma.order.findFirst.mock.calls[0][0].where).toEqual({ id: 'ord-1', buyerId: 'buyer-1' });
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('should not tell the buyer which member of staff replied', async () => {
    const createdAt = new Date();
    prisma.order.findFirst.mockResolvedValue({ buyerId: 'buyer-1' });
    prisma.message.findMany.mockResolvedValue([{ id: 'm-1', body: 'Hello', createdAt, senderId: 'staff-1', readAt: null }]);

    await expect(service.list('ord-1', buyer)).resolves.toEqual([{ id: 'm-1', body: 'Hello', createdAt, isFromBuyer: false }]);
  });

  it('should only mark what the other side wrote as read', async () => {
    prisma.order.findFirst.mockResolvedValue({ buyerId: 'buyer-1' });
    prisma.message.findMany.mockResolvedValue([]);

    await service.list('ord-1', buyer);
    await service.list('ord-1', staff);

    expect(prisma.message.updateMany.mock.calls.map(([call]) => call.where.senderId)).toEqual([
      { not: 'buyer-1' },
      'buyer-1',
    ]);
  });

  it('should tell the other side once, until they have read the conversation', async () => {
    prisma.order.findFirst.mockResolvedValue({ buyerId: 'buyer-1' });
    prisma.message.create.mockResolvedValue({ id: 'msg-1', createdAt: new Date() });
    prisma.message.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await service.send('ord-1', staff, 'Hello');
    await service.send('ord-1', staff, 'Are you there?');
    await service.send('ord-1', buyer, 'Yes');

    expect(notifications.tellAboutOrder.mock.calls.map(([, id, events]) => [id, events])).toEqual([
      ['ord-1', { buyer: 'ORDER_REPLY' }],
      ['ord-1', { staff: 'BUYER_WROTE' }],
    ]);
    expect(prisma.message.count).toHaveBeenLastCalledWith({ where: { orderId: 'ord-1', readAt: null, senderId: 'buyer-1' } });
  });
});
