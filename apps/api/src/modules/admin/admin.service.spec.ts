import { Test } from '@nestjs/testing';
import { OrderStatus, UserRole, VendorStatus } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { VettingService } from '../vendors/vetting.service';

import { AdminService } from './admin.service';

describe('AdminService', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn(), tellVendor: jest.fn() };
  const vetting = { assertReadyForApproval: jest.fn() };
  const tx = {
    order: { findUniqueOrThrow: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    attachment: { updateMany: jest.fn() },
    shipment: { updateMany: jest.fn() },
    orderEvent: { create: jest.fn() },
    vendor: { update: jest.fn() },
    user: { updateMany: jest.fn() },
    auditLog: { create: jest.fn() },
    request: { findFirst: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
    quote: { findUnique: jest.fn(), updateMany: jest.fn() },
    statusChange: { create: jest.fn() },
  };
  const prisma = {
    $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    quote: { count: jest.fn(), findMany: jest.fn(), groupBy: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn() },
    $queryRaw: jest.fn(),
    order: { aggregate: jest.fn(), findMany: jest.fn(), count: jest.fn(), groupBy: jest.fn() },
    request: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
    vendor: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
  };
  let service: AdminService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        { provide: NotificationsService, useValue: notifications },
        { provide: VettingService, useValue: vetting },
      ],
    }).compile();
    service = moduleRef.get(AdminService);
  });

  it('should filter quotes and vendors, and give them in pages', async () => {
    prisma.quote.findMany.mockResolvedValue([{ id: 'q-1' }]);
    prisma.quote.count.mockResolvedValue(21);
    await expect(service.getAllQuotes({ status: 'SENT', vendor: 'eko', page: 2, limit: 20 })).resolves.toEqual({
      data: [{ id: 'q-1' }], pagination: { page: 2, limit: 20, total: 21, totalPages: 2 },
    });
    expect(prisma.quote.findMany.mock.calls[0][0]).toMatchObject({
      where: { status: 'SENT', vendor: { legalName: { contains: 'eko', mode: 'insensitive' } } }, skip: 20, take: 20,
    });

    prisma.vendor.findMany.mockResolvedValue([]);
    prisma.vendor.count.mockResolvedValue(0);
    await service.getAllVendors({ tier: 'GOLD', category: 'SOLAR_POWER', page: 1, limit: 20 });
    expect(prisma.vendor.findMany.mock.calls[0][0]).toMatchObject({
      where: { tier: 'GOLD', categories: { has: 'SOLAR_POWER' } },
    });
  });

  describe('money overview', () => {
    beforeEach(() => {
      prisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 3000 } });
      prisma.order.count.mockResolvedValueOnce(8).mockResolvedValueOnce(1);
      prisma.vendor.count.mockResolvedValue(2);
      prisma.$queryRaw.mockResolvedValue([{ avg_response_time: 5.6 }]);
      prisma.order.groupBy.mockResolvedValue([{ buyerId: 'buyer-1', _count: { id: 2 }, _sum: { totalAmount: 2500 } }]);
      prisma.quote.groupBy.mockResolvedValue([{ vendorId: 'ven-1', _count: { id: 1 }, _sum: { totalAmount: 500 } }]);
      prisma.user.findUnique.mockResolvedValue({ name: 'Ada' });
      prisma.vendor.findUnique.mockResolvedValue({ legalName: 'Eko' });
    });

    it('should total the orders and name the biggest buyers and vendors', async () => {
      await expect(service.getReportsOverview()).resolves.toEqual({
        totalGMV: 3000, totalOrders: 8, activeVendors: 2, avgResponseTime: '6 hours', disputeRate: '12.5%',
        topBuyers: [{ name: 'Ada', orders: 2, gmv: 2500 }],
        topVendors: [{ name: 'Eko', orders: 1, gmv: 500 }],
      });
      // An order leaves Disputed when its dispute is settled, and must still count
      expect(prisma.order.count).toHaveBeenLastCalledWith({ where: { disputes: { some: {} } } });
    });

    it('should show zeros before the first order', async () => {
      prisma.order.count.mockReset().mockResolvedValue(0);
      prisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: null } });
      prisma.$queryRaw.mockResolvedValue([]);
      prisma.order.groupBy.mockResolvedValue([]);
      prisma.quote.groupBy.mockResolvedValue([]);
      await expect(service.getReportsOverview()).resolves.toMatchObject({ totalGMV: 0, avgResponseTime: '0 hours', disputeRate: '0.0%', topBuyers: [] });
    });
  });

  describe('requests', () => {
    it('should never list drafts, even when asked for them', async () => {
      await service.getAllRequests({ status: 'DRAFT', page: 1, limit: 20 });

      expect(prisma.request.findMany.mock.calls[0][0].where).toEqual({
        AND: { status: { not: 'DRAFT' } },
        status: 'DRAFT',
      });
    });

    it('should only take the steps staff can pick, and record each one', async () => {
      tx.request.findFirst.mockResolvedValue({ status: 'SUBMITTED' });
      tx.request.updateMany.mockResolvedValue({ count: 1 });

      await service.updateRequestStatus('req-1', 'UNDER_REVIEW', 'admin-1');

      expect(tx.request.updateMany).toHaveBeenCalledWith({
        where: { id: 'req-1', status: 'SUBMITTED' },
        data: { status: 'UNDER_REVIEW' },
      });
      expect(tx.statusChange.create).toHaveBeenCalledWith({
        data: { requestId: 'req-1', actorId: 'admin-1', fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW' },
      });
    });

    it.each([
      ['SUBMITTED', 'APPROVED'],
      ['SUBMITTED', 'DRAFT'],
      ['UNDER_REVIEW', 'QUOTED'],
      ['APPROVED', 'CANCELLED'],
      ['CANCELLED', 'SUBMITTED'],
    ])('should refuse to move a request from %s to %s', async (from, to) => {
      tx.request.findFirst.mockResolvedValue({ status: from });

      await expect(service.updateRequestStatus('req-1', to, 'admin-1')).rejects.toThrow('cannot be moved');
      expect(tx.request.updateMany).not.toHaveBeenCalled();
    });

    it('should refuse when the request changed at the same moment', async () => {
      tx.request.findFirst.mockResolvedValue({ status: 'SUBMITTED' });
      tx.request.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.updateRequestStatus('req-1', 'CANCELLED', 'admin-1')).rejects.toThrow('cannot be moved');
      expect(tx.statusChange.create).not.toHaveBeenCalled();
    });
  });

  describe('paging', () => {
    it('should load one page and report how many there are', async () => {
      prisma.request.findMany.mockResolvedValue([{ id: 'req-21' }]);
      prisma.request.count.mockResolvedValue(21);

      await expect(service.getAllRequests({ page: 2, limit: 20 })).resolves.toEqual({
        data: [{ id: 'req-21' }],
        pagination: { page: 2, limit: 20, total: 21, totalPages: 2 },
      });
      expect(prisma.request.findMany.mock.calls[0][0]).toMatchObject({
        skip: 20,
        take: 20,
        // The ID settles ties, so no record is shown twice or missed between pages
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
    });

    it('should need both the payment status and the new messages to match, and count the same orders', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ orderId: 'o-1' }]).mockResolvedValueOnce([{ orderId: 'o-2' }]);
      prisma.order.findMany.mockResolvedValue([]);
      prisma.order.count.mockResolvedValue(0);

      await service.getAllOrders({ page: 1, limit: 20, paymentStatus: 'IN_ESCROW', unread: true });

      const { where } = prisma.order.findMany.mock.calls[0][0];
      expect(where.AND).toEqual([{ id: { in: ['o-1'] } }, { id: { in: ['o-2'] } }]);
      expect(prisma.order.count).toHaveBeenCalledWith({ where });
    });
  });

  describe('updateQuoteStatus', () => {
    it('should take a quote back from the buyer when it returns to the vendor', async () => {
      tx.quote.findUnique.mockResolvedValue({ status: 'SENT', requestId: 'req-1', vendorId: 'ven-1' });
      tx.quote.updateMany.mockResolvedValue({ count: 1 });

      await service.updateQuoteStatus('q-1', 'DRAFT', 'admin-1');

      expect(notifications.tellVendor).toHaveBeenCalledWith(tx, 'ven-1', 'QUOTE_RETURNED', '/vendor/quotes/q-1');
      expect(tx.quote.updateMany).toHaveBeenCalledWith({
        where: { id: 'q-1', status: 'SENT' },
        data: { status: 'DRAFT', sharedAt: null, isRecommended: false },
      });
      expect(tx.statusChange.create).toHaveBeenCalledWith({
        data: { requestId: 'req-1', quoteId: 'q-1', actorId: 'admin-1', fromStatus: 'SENT', toStatus: 'DRAFT' },
      });
    });

    it.each([
      ['DRAFT', 'SENT'],
      ['SENT', 'EXPIRED'],
      ['APPROVED', 'SENT'],
      ['REJECTED', 'SENT'],
    ])('should refuse to move a quote from %s to %s', async (from, to) => {
      tx.quote.findUnique.mockResolvedValue({ status: from, requestId: 'req-1' });

      await expect(service.updateQuoteStatus('q-1', to, 'admin-1')).rejects.toThrow('cannot be moved');
      expect(tx.quote.updateMany).not.toHaveBeenCalled();
    });

    it('should leave approval to the buyer', async () => {
      await expect(service.updateQuoteStatus('q-1', 'APPROVED', 'admin-1')).rejects.toThrow('Only the buyer');
      expect(tx.quote.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('updateOrderStatus', () => {
    it('should record the status change in the order history', async () => {
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: OrderStatus.PAID });
      tx.order.update.mockResolvedValue({ id: 'ord-1', status: OrderStatus.IN_FULFILMENT });

      const result = await service.updateOrderStatus('ord-1', 'IN_FULFILMENT', 'admin-1');

      expect(result.status).toBe(OrderStatus.IN_FULFILMENT);
      expect(tx.orderEvent.create).toHaveBeenCalledWith({
        data: {
          orderId: 'ord-1',
          actorId: 'admin-1',
          event: 'ORDER_STATUS_CHANGED_TO_IN_FULFILMENT',
          metadata: { previousStatus: 'PAID', newStatus: 'IN_FULFILMENT' },
        },
      });
    });

    it.each([
      [OrderStatus.PENDING_PAYMENT, 'DELIVERED'],
      [OrderStatus.PAID, 'DELIVERED'],
      // A dispute is opened and settled on its own page
      [OrderStatus.DELIVERED, 'DISPUTED'],
      [OrderStatus.DISPUTED, 'DELIVERED'],
      [OrderStatus.DISPUTED, 'CLOSED'],
      [OrderStatus.CANCELLED, 'PAID'],
      [OrderStatus.DELIVERED, 'NOPE'],
      // These have their own steps: proof of delivery, the payment to the vendor, and a refund by Finance
      [OrderStatus.IN_FULFILMENT, 'DELIVERED'],
      [OrderStatus.DELIVERED, 'CLOSED'],
      [OrderStatus.DELIVERED, 'REFUNDED'],
      [OrderStatus.CLOSED, 'REFUNDED'],
    ])('should not let an admin move an order from %s to %s', async (from, to) => {
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: from });

      await expect(service.updateOrderStatus('ord-1', to, 'admin-1')).rejects.toThrow('cannot move');
      expect(tx.order.update).not.toHaveBeenCalled();
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });

    it('should not record history when the update fails', async () => {
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: OrderStatus.PAID });
      tx.order.update.mockRejectedValue(new Error('update failed'));

      await expect(service.updateOrderStatus('ord-1', 'IN_FULFILMENT', 'admin-1')).rejects.toThrow('update failed');
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['PAID', 'IN_FULFILMENT', 'FULFILMENT'],
    ['IN_FULFILMENT', 'CANCELLED', 'CANCELLED'],
    ['CONFIRMED', 'PENDING_PAYMENT', undefined],
  ])('should move the request along when the order goes from %s to %s', async (from, to, requestStatus) => {
    tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: from });
    tx.order.update.mockResolvedValue({ id: 'ord-1', status: to });

    await service.updateOrderStatus('ord-1', to, 'admin-1');

    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: 'ord-1' },
      data: { status: to, request: { update: { status: requestStatus } } },
    });
  });

  describe('approveDelivery', () => {
    beforeEach(() => {
      tx.order.updateMany.mockResolvedValue({ count: 1 });
      tx.attachment.updateMany.mockResolvedValue({ count: 2 });
      tx.shipment.updateMany.mockResolvedValue({ count: 0 });
    });

    it('should mark the proof, move the order and request to Delivered, and record who approved it', async () => {
      await service.approveDelivery('ord-1', ['f-1', 'f-2'], 'admin-1');

      expect(tx.order.updateMany).toHaveBeenCalledWith({ where: { id: 'ord-1', status: 'IN_FULFILMENT' }, data: { status: 'DELIVERED' } });
      expect(tx.attachment.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['f-1', 'f-2'] }, orderId: 'ord-1', fileType: { in: ['application/pdf', 'image/jpeg', 'image/png'] } },
        data: { isDeliveryProof: true },
      });
      expect(tx.orderEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'admin-1', event: 'ORDER_STATUS_CHANGED_TO_DELIVERED' }),
      });
      expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 'ord-1' }, data: { request: { update: { status: 'DELIVERED' } } } });
    });

    it('should tell the buyer only when no tracked delivery already did', async () => {
      await service.approveDelivery('ord-1', ['f-1', 'f-2'], 'admin-1');
      tx.shipment.updateMany.mockResolvedValue({ count: 1 });
      await service.approveDelivery('ord-1', ['f-1', 'f-2'], 'admin-1');

      expect(notifications.tellAboutOrder.mock.calls.map(([, , events]) => events)).toEqual([
        { buyer: 'DELIVERY_COMPLETED', vendor: 'DELIVERY_APPROVED' },
        { buyer: undefined, vendor: 'DELIVERY_APPROVED' },
      ]);
    });

    it('should refuse an order that is not in fulfilment', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.approveDelivery('ord-1', ['f-1'], 'admin-1')).rejects.toThrow('in fulfilment');
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });

    it('should refuse proof from another order, or a file that is not a photo or note', async () => {
      tx.attachment.updateMany.mockResolvedValue({ count: 1 });
      await expect(service.approveDelivery('ord-1', ['f-1', 'f-2'], 'admin-1')).rejects.toThrow('from the documents of this order');
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });
  });

  describe('vendor role', () => {
    const grant = { where: { id: 'user-1', role: UserRole.BUYER }, data: { role: UserRole.VENDOR } };

    it('should turn the linked buyer into a vendor on approval and audit it', async () => {
      tx.vendor.update.mockResolvedValue({ id: 'v-1', userId: 'user-1', status: VendorStatus.APPROVED });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await service.updateVendorStatus('v-1', 'APPROVED', 'admin-1');

      expect(tx.user.updateMany).toHaveBeenCalledWith(grant);
      expect(tx.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'admin-1', action: 'GRANT_VENDOR_ROLE', resourceId: 'user-1' }),
      });
    });

    it('should not approve a vendor whose checks are not finished', async () => {
      vetting.assertReadyForApproval.mockRejectedValue(new Error('cannot be approved yet'));

      await expect(service.updateVendorStatus('v-1', 'APPROVED', 'admin-1')).rejects.toThrow('cannot be approved yet');

      expect(tx.vendor.update).not.toHaveBeenCalled();
    });

    it('should not audit when the user is not a buyer', async () => {
      tx.vendor.update.mockResolvedValue({ id: 'v-1', userId: 'user-1', status: VendorStatus.APPROVED });
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await service.updateVendorStatus('v-1', 'APPROVED', 'admin-1');

      expect(tx.auditLog.create).not.toHaveBeenCalled();
    });

    it.each([
      ['the vendor is not approved', { userId: 'user-1', status: VendorStatus.SUSPENDED }],
      ['no user is linked', { userId: null, status: VendorStatus.APPROVED }],
    ])('should not grant the role when %s', async (_label, vendor) => {
      tx.vendor.update.mockResolvedValue({ id: 'v-1', ...vendor });

      await service.updateVendorStatus('v-1', vendor.status, 'admin-1');

      expect(tx.user.updateMany).not.toHaveBeenCalled();
    });

    it('should grant the role when a buyer is linked to an approved vendor', async () => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'v-1', userId: null });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', role: UserRole.BUYER, vendorProfile: null });
      tx.vendor.update.mockResolvedValue({ id: 'v-1', userId: 'user-1', status: VendorStatus.APPROVED });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await service.linkVendorUser('v-1', 'user-1', 'admin-1');

      expect(tx.user.updateMany).toHaveBeenCalledWith(grant);
    });

    it('should refuse to link staff to a vendor', async () => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'v-1', userId: null });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', role: UserRole.FINANCE, vendorProfile: null });

      await expect(service.linkVendorUser('v-1', 'user-1', 'admin-1')).rejects.toThrow('must be a buyer or vendor');
    });
  });
});
