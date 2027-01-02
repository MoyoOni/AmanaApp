import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

import { DisputesService } from './disputes.service';

describe('DisputesService', () => {
  const notifications = { tellAboutOrder: jest.fn() };
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    order: { findFirst: jest.fn(), findUniqueOrThrow: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    request: { update: jest.fn() },
    dispute: {
      create: jest.fn(), count: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), findUniqueOrThrow: jest.fn(),
      groupBy: jest.fn(), updateMany: jest.fn(),
    },
    disputeReply: { create: jest.fn() },
    orderEvent: { create: jest.fn() },
    auditLog: { create: jest.fn() },
  };
  const buyer = { id: 'buyer-1', email: 'b@test.ng', role: UserRole.BUYER };
  const vendor = { id: 'vendor-user-1', email: 'v@test.ng', role: UserRole.VENDOR };
  const admin = { id: 'admin-1', email: 'a@test.ng', role: UserRole.ADMIN };
  const report = { orderId: 'ord-1', type: 'DAMAGED_GOODS' as const, description: 'Two panels are cracked' };
  let service: DisputesService;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((work: (tx: typeof prisma) => unknown) => work(prisma));
    prisma.order.updateMany.mockResolvedValue({ count: 1 });
    prisma.dispute.updateMany.mockResolvedValue({ count: 1 });
    prisma.dispute.create.mockResolvedValue({ id: 'dis-1' });
    const moduleRef = await Test.createTestingModule({
      providers: [
        DisputesService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();
    service = moduleRef.get(DisputesService);
  });

  describe('opening', () => {
    const order = { status: 'IN_FULFILMENT', requestId: 'req-1', disputes: [], payments: [] };

    it('should hold the order, remember where it was, and tell everyone', async () => {
      prisma.order.findFirst.mockResolvedValue(order);

      await expect(service.create(buyer, report)).resolves.toEqual({ id: 'dis-1' });

      expect(prisma.order.updateMany).toHaveBeenCalledWith({ where: { id: 'ord-1', status: 'IN_FULFILMENT' }, data: { status: 'DISPUTED' } });
      expect(prisma.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'DISPUTED' } });
      expect(prisma.dispute.create).toHaveBeenCalledWith({ data: { ...report, raisedById: 'buyer-1', heldStatus: 'IN_FULFILMENT' } });
      expect(notifications.tellAboutOrder).toHaveBeenCalledWith(prisma, 'ord-1', {
        buyer: 'DISPUTE_OPENED', vendor: 'DISPUTE_OPENED', staff: 'DISPUTE_OPENED',
      });
    });

    it.each([
      ['a buyer', buyer, { buyerId: 'buyer-1' }],
      ['a vendor', vendor, { quote: { vendor: { userId: 'vendor-user-1' } } }],
      ['staff', admin, {}],
    ])('should look only at the orders of %s', async (_who, user, where) => {
      prisma.order.findFirst.mockResolvedValue(null);
      await expect(service.create(user, report)).rejects.toThrow('Order not found');
      expect(prisma.order.findFirst.mock.calls[0][0].where).toEqual({ id: 'ord-1', ...where });
    });

    it('should take over an older order that was marked Disputed by hand', async () => {
      prisma.order.findFirst.mockResolvedValue({ ...order, status: 'DISPUTED' });
      await service.create(admin, report);
      expect(prisma.dispute.create.mock.calls[0][0].data.heldStatus).toBe('DELIVERED');
    });

    it.each([
      ['is not paid', { status: 'CONFIRMED' }, 'from the moment an order is paid'],
      ['was cancelled', { status: 'CANCELLED' }, 'from the moment an order is paid'],
      ['is complete', { status: 'CLOSED' }, 'vendor has been paid'],
      ['already has an open dispute', { disputes: [{ id: 'dis-0' }] }, 'already looking into'],
      ['has a refund on its way', { payments: [{ id: 'pay-1' }] }, 'refund on this order'],
    ])('should refuse when the order %s', async (_case, change, message) => {
      prisma.order.findFirst.mockResolvedValue({ ...order, ...change });
      await expect(service.create(buyer, report)).rejects.toThrow(message);
      expect(prisma.dispute.create).not.toHaveBeenCalled();
    });

    it('should refuse when the order moved on at the same moment', async () => {
      prisma.order.findFirst.mockResolvedValue(order);
      prisma.order.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.create(buyer, report)).rejects.toThrow('just changed');
      expect(prisma.dispute.create).not.toHaveBeenCalled();
    });
  });

  describe('settling', () => {
    const order = {
      status: 'DISPUTED', requestId: 'req-1',
      payments: [{ amount: 1000, refunds: [] as object[] }],
      disputes: [{ id: 'dis-1', heldStatus: 'DELIVERED', refundTotal: null as number | null }],
    };
    const settle = (outcome: 'REPLACED' | 'PARTIAL_REFUND' | 'FULL_REFUND' | 'NO_FAULT', refundAmount?: number) =>
      service.settle('dis-1', 'admin-1', { outcome, refundAmount, resolution: 'We looked at the photos' });
    const saved = () => prisma.dispute.updateMany.mock.calls[0][0].data;

    beforeEach(() => {
      prisma.dispute.findUnique.mockResolvedValue({ orderId: 'ord-1' });
      prisma.order.findUniqueOrThrow.mockResolvedValue(order);
    });

    it.each([
      ['PAID', 'APPROVED'],
      ['IN_FULFILMENT', 'FULFILMENT'],
      ['DELIVERED', 'DELIVERED'],
      [null, 'DELIVERED'],
    ])('should put an order that was %s back, with its request', async (heldStatus, requestStatus) => {
      prisma.order.findUniqueOrThrow.mockResolvedValue({ ...order, disputes: [{ id: 'dis-1', heldStatus, refundTotal: null }] });
      await settle('NO_FAULT');
      expect(prisma.order.update).toHaveBeenCalledWith({ where: { id: 'ord-1' }, data: { status: heldStatus ?? 'DELIVERED' } });
      expect(prisma.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: requestStatus } });
      expect(saved()).toMatchObject({ status: 'RESOLVED', outcome: 'NO_FAULT', refundAmount: null, refundTotal: null, resolvedById: 'admin-1' });
      // Payouts look for who approved the delivery, and that must stay the same person
      expect(prisma.orderEvent.create.mock.calls[0][0].data.event).toBe('DISPUTE_SETTLED');
    });

    it.each([
      ['a full refund of everything', 'FULL_REFUND' as const, undefined, {}, { refundAmount: 1000, refundTotal: 1000 }],
      ['a partial refund', 'PARTIAL_REFUND' as const, 300, {}, { refundAmount: 300, refundTotal: 300 }],
      [
        'a partial refund after an earlier one', 'PARTIAL_REFUND' as const, 300,
        { payments: [{ amount: 1000, refunds: [{ amount: 200, status: 'PROCESSED' }] }] }, { refundAmount: 300, refundTotal: 500 },
      ],
      [
        'a partial refund while an earlier agreed one is not made yet', 'PARTIAL_REFUND' as const, 300,
        { disputes: [...order.disputes, { id: 'dis-0', heldStatus: 'DELIVERED', refundTotal: 400 }] }, { refundAmount: 300, refundTotal: 700 },
      ],
    ])('should agree %s and tell Finance', async (_case, outcome, amount, change, agreed) => {
      prisma.order.findUniqueOrThrow.mockResolvedValue({ ...order, ...change });
      await settle(outcome, amount);
      expect(saved()).toMatchObject(agreed);
      expect(notifications.tellAboutOrder).toHaveBeenCalledWith(prisma, 'ord-1', expect.objectContaining({ staff: 'REFUND_AGREED' }));
    });

    it('should not tell Finance when there is nothing to refund', async () => {
      await settle('REPLACED');
      expect(notifications.tellAboutOrder.mock.calls[0][2].staff).toBeUndefined();
    });

    it('should refuse a partial refund of everything, and a refund without money', async () => {
      await expect(settle('PARTIAL_REFUND', 1000)).rejects.toThrow('must be less than');
      prisma.order.findUniqueOrThrow.mockResolvedValue({ ...order, payments: [] });
      await expect(settle('FULL_REFUND')).rejects.toThrow('no money left');
      expect(prisma.dispute.updateMany).not.toHaveBeenCalled();
    });

    it('should settle once', async () => {
      prisma.dispute.updateMany.mockResolvedValue({ count: 0 });
      await expect(settle('NO_FAULT')).rejects.toThrow('already settled');
      expect(prisma.order.update).not.toHaveBeenCalled();
      prisma.dispute.findUnique.mockResolvedValue(null);
      await expect(settle('NO_FAULT')).rejects.toThrow('not found');
    });
  });

  describe('replying', () => {
    beforeEach(() => {
      prisma.dispute.findFirst.mockResolvedValue({ orderId: 'ord-1', status: 'OPEN' });
      prisma.disputeReply.create.mockResolvedValue({ id: 'reply-1' });
    });

    it('should keep a vendor on their own side, whatever they send', async () => {
      await service.reply(vendor, 'dis-1', { body: 'They left our store whole', side: 'BUYER' });
      expect(prisma.disputeReply.create).toHaveBeenCalledWith({
        data: { disputeId: 'dis-1', side: 'VENDOR', authorId: 'vendor-user-1', body: 'They left our store whole' },
      });
      expect(notifications.tellAboutOrder).toHaveBeenCalledWith(prisma, 'ord-1', { staff: 'DISPUTE_REPLY' });
    });

    it('should tell only the side staff write to', async () => {
      await service.reply(admin, 'dis-1', { body: 'Please send a photo', side: 'BUYER' });
      expect(notifications.tellAboutOrder).toHaveBeenCalledWith(prisma, 'ord-1', { buyer: 'DISPUTE_REPLY' });
      await expect(service.reply(admin, 'dis-1', { body: 'Hello' })).rejects.toThrow('Choose whether');
    });

    it('should refuse replies to another person’s or a settled dispute', async () => {
      prisma.dispute.findFirst.mockResolvedValueOnce(null).mockResolvedValue({ orderId: 'ord-1', status: 'RESOLVED' });
      await expect(service.reply(buyer, 'dis-1', { body: 'Hello' })).rejects.toThrow('not found');
      await expect(service.reply(buyer, 'dis-1', { body: 'Hello' })).rejects.toThrow('already settled');
    });
  });

  it('should show a vendor the buyer’s report without contact details, and only the vendor’s own conversation', async () => {
    prisma.dispute.findMany.mockResolvedValue([
      {
        id: 'dis-1', raisedById: 'buyer-1', description: 'Broken. Call me on 0803 123 4567', raisedBy: { role: 'BUYER' },
        attachments: [{ id: 'f-1', fileName: 'call 08031234567.jpg', uploadedBy: 'buyer-1' }, { id: 'f-2', fileName: 'mine.jpg', uploadedBy: 'vendor-user-1' }],
        replies: [{ id: 'r-1', body: 'Was it packed?', author: { role: 'ADMIN' } }],
      },
    ]);

    const [dispute] = await service.findForOrder(vendor, 'ord-1');

    expect(prisma.dispute.findMany.mock.calls[0][0]).toMatchObject({
      where: { orderId: 'ord-1', order: { quote: { vendor: { userId: 'vendor-user-1' } } } },
      include: {
        attachments: { where: { OR: [{ uploadedBy: 'vendor-user-1' }, { sharedWithVendors: true }] } },
        replies: { where: { side: 'VENDOR' } },
      },
    });
    expect(JSON.stringify(dispute)).not.toMatch(/0803/);
    expect(dispute).toMatchObject({ isYours: false, files: [{ isYours: false }, { fileName: 'mine.jpg', isYours: true }], replies: [{ isFromAmana: true }] });
  });

  it('should not show a buyer the files of others', async () => {
    prisma.dispute.findMany.mockResolvedValue([]);
    await service.findForOrder(buyer, 'ord-1');
    expect(prisma.dispute.findMany.mock.calls[0][0].include.attachments.where).toEqual({ OR: [{ uploadedBy: 'buyer-1' }] });
  });

  it('should take up only a new dispute, and rate only an open one', async () => {
    prisma.dispute.findUniqueOrThrow.mockResolvedValue({ orderId: 'ord-1' });
    await expect(service.investigate('dis-1', 'admin-1')).resolves.toEqual({ id: 'dis-1' });
    await expect(service.setSeverity('dis-1', 'MAJOR')).resolves.toEqual({ id: 'dis-1' });

    prisma.dispute.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.investigate('dis-1', 'admin-1')).rejects.toThrow('Only a new dispute');
    prisma.dispute.findUnique.mockResolvedValueOnce({ id: 'dis-1' }).mockResolvedValue(null);
    await expect(service.setSeverity('dis-1', 'MAJOR')).rejects.toThrow('already settled');
    await expect(service.setSeverity('nope', 'MAJOR')).rejects.toThrow('not found');
  });

  it('should list in pages', async () => {
    prisma.dispute.findMany.mockResolvedValue([{ id: 'dis-1' }]);
    prisma.dispute.count.mockResolvedValue(21);
    await expect(service.findAll({ page: 2, limit: 10, status: 'OPEN' })).resolves.toEqual({
      data: [{ id: 'dis-1' }], pagination: { page: 2, limit: 10, total: 21, totalPages: 3 },
    });
    expect(prisma.dispute.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }));
  });

  it('should count disputes by status and work out the time to a decision', async () => {
    prisma.dispute.count.mockResolvedValueOnce(4).mockResolvedValueOnce(3).mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    await expect(service.getDisputeStats()).resolves.toEqual({ open: 4, underInvestigation: 3, resolved: 2, closed: 1, total: 10 });

    prisma.dispute.groupBy.mockResolvedValue([]);
    prisma.$queryRaw.mockResolvedValueOnce([{ avg_resolution_time: 30.4 }]).mockResolvedValueOnce([{ avg_resolution_time: null }]);
    await expect(service.getDisputeAnalytics()).resolves.toMatchObject({ avgResolutionTimeHours: 30 });
    await expect(service.getDisputeAnalytics()).resolves.toMatchObject({ avgResolutionTimeHours: 0 });
  });
});
