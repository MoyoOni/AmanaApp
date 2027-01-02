import type { PrismaService } from '../../db/prisma.service';

import type { MessageSender } from './message-sender.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const db = {
    notification: { createMany: jest.fn(), findMany: jest.fn(), count: jest.fn(), updateMany: jest.fn() },
    order: { findUniqueOrThrow: jest.fn() },
    request: { findUniqueOrThrow: jest.fn() },
    vendor: { findMany: jest.fn() },
    user: { findMany: jest.fn() },
  };
  const sender = { canSendEmail: jest.fn(), canSendSms: jest.fn() };
  const service = new NotificationsService(db as unknown as PrismaService, sender as unknown as MessageSender);
  const tx = db as unknown as Parameters<NotificationsService['tellAboutOrder']>[0];
  const saved = () =>
    db.notification.createMany.mock.calls
      .flatMap(([{ data }]) => data)
      .map((row: { userId: string; channel: string; payload: { href: string } }) => `${row.userId} ${row.channel} ${row.payload.href}`);

  beforeEach(() => {
    jest.resetAllMocks();
    sender.canSendEmail.mockReturnValue(true);
    sender.canSendSms.mockReturnValue(true);
    db.order.findUniqueOrThrow.mockResolvedValue({ number: 7, buyerId: 'buyer', quote: { vendor: { userId: 'vendor' } } });
    db.request.findUniqueOrThrow.mockResolvedValue({ number: 8, buyerId: 'buyer' });
  });

  it('should tell buyer and vendor about a payment, each with a link to their own page', async () => {
    await service.tellAboutOrder(tx, 'o1', { buyer: 'PAYMENT_RECEIVED', vendor: 'ORDER_PAID' });

    expect(saved()).toEqual([
      'buyer IN_APP /dashboard/orders/o1', 'buyer EMAIL /dashboard/orders/o1', 'buyer SMS /dashboard/orders/o1',
      'vendor IN_APP /vendor/orders/o1', 'vendor EMAIL /vendor/orders/o1', 'vendor SMS /vendor/orders/o1',
    ]);
  });

  it('should not text about things that can wait', async () => {
    await service.tellAboutRequest(tx, 'r1', { buyer: 'QUOTES_READY' });
    expect(saved()).toEqual(['buyer IN_APP /requests/r1', 'buyer EMAIL /requests/r1']);
  });

  it('should only use the app when no service is set up', async () => {
    sender.canSendEmail.mockReturnValue(false);
    sender.canSendSms.mockReturnValue(false);
    await service.tellAboutOrder(tx, 'o1', { buyer: 'PAYMENT_RECEIVED' });
    expect(saved()).toEqual(['buyer IN_APP /dashboard/orders/o1']);
  });

  it('should tell active staff of the right role, in the app only', async () => {
    db.user.findMany.mockResolvedValue([{ id: 'finance-1' }]);
    await service.tellAboutOrder(tx, 'o1', { staff: 'UNEXPECTED_PAYMENT' });

    expect(db.user.findMany).toHaveBeenCalledWith({ where: { role: 'FINANCE', isActive: true }, select: { id: true } });
    expect(saved()).toEqual(['finance-1 IN_APP /admin/finance']);
  });

  it('should skip a vendor without a login', async () => {
    db.order.findUniqueOrThrow.mockResolvedValue({ number: 7, buyerId: 'buyer', quote: { vendor: { userId: null } } });
    await service.tellAboutOrder(tx, 'o1', { vendor: 'ORDER_PAID' });
    db.vendor.findMany.mockResolvedValue([{ userId: null }, { userId: 'vendor-2' }]);
    await service.tellAboutRequest(tx, 'r1', { invitedVendorIds: ['v1', 'v2'] });
    expect(saved()).toEqual(['vendor-2 IN_APP /vendor/requests', 'vendor-2 EMAIL /vendor/requests']);
  });

  it("should only list and mark the person's own messages in the app", async () => {
    db.notification.findMany.mockResolvedValue([{ id: 'n1', payload: { title: 'T', body: 'B', href: '/x' }, readAt: null, createdAt: 1 }]);
    db.notification.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.list('me')).resolves.toEqual([{ id: 'n1', title: 'T', body: 'B', href: '/x', isRead: false, createdAt: 1 }]);
    await service.markAllRead('me');
    expect(db.notification.findMany.mock.calls[0][0].where).toEqual({ userId: 'me', channel: 'IN_APP' });
    expect(db.notification.updateMany.mock.calls[0][0].where).toEqual({ userId: 'me', channel: 'IN_APP', readAt: null });
  });
});
