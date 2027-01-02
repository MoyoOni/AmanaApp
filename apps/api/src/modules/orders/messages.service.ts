import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { NotificationsService } from '../notifications/notifications.service';

// One conversation per order, between the buyer and Amana. Vendors are never part of it.
@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(orderId: string, user: AuthUser) {
    const buyerId = await this.getBuyerId(orderId, user);
    // Finance only looks on, so a message they open still waits for an answer
    if (user.role !== UserRole.FINANCE) {
      await this.prisma.message.updateMany({
        // Opening the conversation marks what the other side wrote as read
        where: { orderId, readAt: null, senderId: user.id === buyerId ? { not: buyerId } : buyerId },
        data: { readAt: new Date() },
      });
    }
    const messages = await this.prisma.message.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });

    // The buyer sees replies as coming from Amana, not from a named member of staff
    return messages.map(({ id, body, createdAt, senderId }) => ({ id, body, createdAt, isFromBuyer: senderId === buyerId }));
  }

  async send(orderId: string, user: AuthUser, body: string) {
    const buyerId = await this.getBuyerId(orderId, user);
    const isFromBuyer = user.id === buyerId;
    // One notice is enough until the other side has read the conversation
    const unread = await this.prisma.message.count({ where: { orderId, readAt: null, senderId: isFromBuyer ? buyerId : { not: buyerId } } });
    const message = await this.prisma.$transaction(async (tx) => {
      if (unread === 0) await this.notifications.tellAboutOrder(tx, orderId, isFromBuyer ? { staff: 'BUYER_WROTE' } : { buyer: 'ORDER_REPLY' });
      return tx.message.create({ data: { orderId, senderId: user.id, body } });
    });
    return { id: message.id, body, createdAt: message.createdAt, isFromBuyer };
  }

  private async getBuyerId(orderId: string, user: AuthUser) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, ...(user.role === UserRole.BUYER && { buyerId: user.id }) },
      select: { buyerId: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order.buyerId;
  }
}
