import { Injectable } from '@nestjs/common';
import { NotificationChannel, NotificationStatus, type OrderStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';

import { PrismaService } from '../../db/prisma.service';
import { MessageSender } from './message-sender.service';
import { type MessageText, ORDER_MESSAGES, REQUEST_MESSAGES, STAFF_MESSAGES, VENDOR_MESSAGES } from './messages';
import { payloadSchema } from './payload';

const LIST_SIZE = 50;

type Db = Pick<Prisma.TransactionClient, 'notification' | 'order' | 'request' | 'vendor'> & {
  user: Pick<Prisma.TransactionClient['user'], 'findMany'>;
};
type OrderEvent = keyof typeof ORDER_MESSAGES;
type StaffEvent = keyof typeof STAFF_MESSAGES;

const STAFF_PAGES: Partial<Record<StaffEvent, string>> = {
  DISPUTE_OPENED: '/admin/disputes',
  DISPUTE_REPLY: '/admin/disputes',
  REFUND_AGREED: '/admin/finance',
  UNEXPECTED_PAYMENT: '/admin/finance',
};

// Who to tell when an order's status changes, whichever screen it was changed from
export const EVENTS_FOR_ORDER_STATUS: Partial<Record<OrderStatus, { buyer: OrderEvent; vendor: OrderEvent }>> = {
  PAID: { buyer: 'PAYMENT_RECEIVED', vendor: 'ORDER_PAID' },
  CANCELLED: { buyer: 'ORDER_CANCELLED', vendor: 'ORDER_STOPPED' },
};

// Messages are saved together with the change they are about, so that none is sent for a change that failed.
// MessageSender sends the emails and SMS afterwards.
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: MessageSender,
  ) {}

  async tellAboutOrder(db: Db, orderId: string, events: { buyer?: OrderEvent; vendor?: OrderEvent; staff?: StaffEvent }) {
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { number: true, buyerId: true, quote: { select: { vendor: { select: { userId: true } } } } },
    });
    const ref = `AM-${order.number}`;
    const vendorUserId = order.quote.vendor?.userId;

    if (events.buyer) await this.save(db, events.buyer, [order.buyerId], ORDER_MESSAGES[events.buyer](ref), `/dashboard/orders/${orderId}`);
    if (events.vendor && vendorUserId) {
      await this.save(db, events.vendor, [vendorUserId], ORDER_MESSAGES[events.vendor](ref), `/vendor/orders/${orderId}`);
    }
    if (events.staff) await this.saveForStaff(db, events.staff, ref, STAFF_PAGES[events.staff] ?? `/admin/orders/${orderId}/messages`);
  }

  async tellAboutRequest(db: Db, requestId: string, events: { buyer?: 'QUOTES_READY'; invitedVendorIds?: string[]; staff?: StaffEvent }) {
    const { number, buyerId } = await db.request.findUniqueOrThrow({ where: { id: requestId }, select: { number: true, buyerId: true } });
    const ref = `RQ-${number}`;

    if (events.buyer) await this.save(db, events.buyer, [buyerId], REQUEST_MESSAGES[events.buyer](ref), `/requests/${requestId}`);
    if (events.invitedVendorIds?.length) {
      const vendors = await db.vendor.findMany({ where: { id: { in: events.invitedVendorIds } }, select: { userId: true } });
      const userIds = vendors.flatMap(({ userId }) => userId ?? []);
      await this.save(db, 'INVITED_TO_QUOTE', userIds, REQUEST_MESSAGES.INVITED_TO_QUOTE(ref), '/vendor/requests');
    }
    if (events.staff) await this.saveForStaff(db, events.staff, ref, `/admin/requests/${requestId}`);
  }

  async tellVendor(db: Db, vendorId: string, event: keyof typeof VENDOR_MESSAGES, href: string) {
    const vendor = await db.vendor.findUnique({ where: { id: vendorId }, select: { userId: true } });
    if (vendor?.userId) await this.save(db, event, [vendor.userId], VENDOR_MESSAGES[event], href);
  }

  async tellStaffAboutVendor(db: Db, vendorId: string, legalName: string) {
    await this.saveForStaff(db, 'VENDOR_APPLIED', legalName, `/admin/vendors/${vendorId}`);
  }

  async list(userId: string) {
    const rows = await this.prisma.notification.findMany({
      where: { userId, channel: NotificationChannel.IN_APP },
      orderBy: { createdAt: 'desc' },
      take: LIST_SIZE,
    });
    return rows.map(({ id, payload, readAt, createdAt }) => ({ id, ...payloadSchema.parse(payload), isRead: readAt !== null, createdAt }));
  }

  async countUnread(userId: string) {
    return { count: await this.prisma.notification.count({ where: { userId, channel: NotificationChannel.IN_APP, readAt: null } }) };
  }

  async markAllRead(userId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, channel: NotificationChannel.IN_APP, readAt: null },
      data: { readAt: new Date() },
    });
    return { count };
  }

  private async saveForStaff(db: Db, event: StaffEvent, ref: string, href: string) {
    const { role, title, body } = STAFF_MESSAGES[event];
    const staff = await db.user.findMany({ where: { role, isActive: true }, select: { id: true } });
    await this.saveInApp(db, event, staff.map(({ id }) => id), { title: `${ref}: ${title}`, body, href });
  }

  private async save(db: Db, event: string, userIds: string[], { title, body, isSms }: MessageText, href: string) {
    const payload = { title, body, href };
    await this.saveInApp(db, event, userIds, payload);

    // Nothing is stored for a service that is not set up, or old messages would all go out on the day it is
    const channels = [
      ...(this.sender.canSendEmail() ? [NotificationChannel.EMAIL] : []),
      ...(isSms && this.sender.canSendSms() ? [NotificationChannel.SMS] : []),
    ];
    await db.notification.createMany({
      data: userIds.flatMap((userId) => channels.map((channel) => ({ userId, channel, event, payload }))),
    });
  }

  private async saveInApp(db: Db, event: string, userIds: string[], payload: z.infer<typeof payloadSchema>) {
    const sentAt = new Date();
    await db.notification.createMany({
      data: userIds.map((userId) => ({
        userId, channel: NotificationChannel.IN_APP, event, payload, status: NotificationStatus.SENT, sentAt,
      })),
    });
  }
}
