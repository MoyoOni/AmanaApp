import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

// One conversation per order, between the buyer and Amana. Vendors are never part of it.
@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(orderId: string, user: AuthUser) {
    const buyerId = await this.getBuyerId(orderId, user);
    await this.prisma.message.updateMany({
      // Opening the conversation marks what the other side wrote as read
      where: { orderId, readAt: null, senderId: user.id === buyerId ? { not: buyerId } : buyerId },
      data: { readAt: new Date() },
    });
    const messages = await this.prisma.message.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });

    // The buyer sees replies as coming from Amana, not from a named member of staff
    return messages.map(({ id, body, createdAt, senderId }) => ({ id, body, createdAt, isFromBuyer: senderId === buyerId }));
  }

  async send(orderId: string, user: AuthUser, body: string) {
    const buyerId = await this.getBuyerId(orderId, user);
    const message = await this.prisma.message.create({ data: { orderId, senderId: user.id, body } });
    return { id: message.id, body, createdAt: message.createdAt, isFromBuyer: user.id === buyerId };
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
