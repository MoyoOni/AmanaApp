import { Test } from '@nestjs/testing';
import { OrderStatus, UserRole, VendorStatus } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

import { AdminService } from './admin.service';

describe('AdminService', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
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
    quote: { updateMany: jest.fn(), findUnique: jest.fn() },
    $queryRaw: jest.fn(),
    order: { findMany: jest.fn(), count: jest.fn() },
    request: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
    vendor: { findUnique: jest.fn() },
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
      ],
    }).compile();
    service = moduleRef.get(AdminService);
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
      tx.quote.findUnique.mockResolvedValue({ status: 'SENT', requestId: 'req-1' });
      tx.quote.updateMany.mockResolvedValue({ count: 1 });

      await service.updateQuoteStatus('q-1', 'DRAFT', 'admin-1');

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
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: OrderStatus.DELIVERED });
      tx.order.update.mockResolvedValue({ id: 'ord-1', status: OrderStatus.DISPUTED });

      const result = await service.updateOrderStatus('ord-1', 'DISPUTED', 'admin-1');

      expect(result.status).toBe(OrderStatus.DISPUTED);
      expect(tx.orderEvent.create).toHaveBeenCalledWith({
        data: {
          orderId: 'ord-1',
          actorId: 'admin-1',
          event: 'ORDER_STATUS_CHANGED_TO_DISPUTED',
          metadata: { previousStatus: 'DELIVERED', newStatus: 'DISPUTED' },
        },
      });
    });

    it.each([
      [OrderStatus.PENDING_PAYMENT, 'DELIVERED'],
      [OrderStatus.PAID, 'DELIVERED'],
      [OrderStatus.DISPUTED, 'DELIVERED'],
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
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: OrderStatus.DELIVERED });
      tx.order.update.mockRejectedValue(new Error('update failed'));

      await expect(service.updateOrderStatus('ord-1', 'DISPUTED', 'admin-1')).rejects.toThrow('update failed');
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['PAID', 'IN_FULFILMENT', 'FULFILMENT'],
    ['DISPUTED', 'CLOSED', 'CLOSED'],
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
