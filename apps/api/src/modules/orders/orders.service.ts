import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { orderStatusesByHand, REQUEST_STATUS_FOR_ORDER, QUOTE_APPROVAL_REQUEST_STATUSES, UNPAID_ORDER_STATUSES } from '@amana/core';
import { OrderStatus, Prisma, QuoteStatus, RefundStatus, RequestStatus, UserRole } from '@prisma/client';

import { BLOCKED_VENDOR_STATUSES } from '../auth/account-access';
import { IntegrationsService } from '../integrations/integrations.service';
import { EVENTS_FOR_ORDER_STATUS, NotificationsService } from '../notifications/notifications.service';
import { earliestValidDate } from '../quotes/quote-validity';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly notifications: NotificationsService,
  ) {}

  async createFromQuote(quoteId: string, buyerId: string) {
    const quote = await this.prisma.quote.findFirst({
      where: { id: quoteId, request: { buyerId } },
    });

    if (!quote) {
      throw new NotFoundException('Quote not found');
    }

    if (!quote.vendorId) {
      throw new BadRequestException('This quote does not have an assigned vendor');
    }

    return this.prisma.$transaction(async (tx) => {
      // Conditional updates, so that two approvals at the same time cannot both succeed
      const request = await tx.request.updateMany({
        where: { id: quote.requestId, status: { in: [...QUOTE_APPROVAL_REQUEST_STATUSES] } },
        data: { status: RequestStatus.APPROVED },
      });
      if (request.count === 0) {
        throw new BadRequestException('A quote can no longer be approved for this request');
      }

      // The total must still be the one that goes on the order
      const approved = await tx.quote.updateMany({
        where: {
          id: quote.id,
          status: QuoteStatus.SENT,
          sharedAt: { not: null },
          validUntil: { gte: earliestValidDate() },
          totalAmount: quote.totalAmount,
          vendor: { status: { notIn: BLOCKED_VENDOR_STATUSES } },
        },
        data: { status: QuoteStatus.APPROVED },
      });
      if (approved.count === 0) {
        throw new BadRequestException('This quote has expired or is no longer available');
      }

      const order = await tx.order.create({
        data: {
          requestId: quote.requestId,
          quoteId: quote.id,
          buyerId: buyerId,
          totalAmount: quote.totalAmount,
          currency: quote.currency,
          status: OrderStatus.CONFIRMED,
        },
        include: {
          request: true,
          quote: {
            include: {
              vendor: BUYER_VENDOR_VIEW,
              lineItems: true,
            },
          },
          buyer: { select: { id: true, name: true, email: true } },
        },
      });
      await this.notifications.tellAboutOrder(tx, order.id, { vendor: 'QUOTE_APPROVED' });
      return order;
    });
  }

  async findAll(filters?: {
    buyerId?: string;
    vendorUserId?: string;
    status?: OrderStatus;
    startDate?: Date;
    endDate?: Date;
  }) {
    const isVendor = Boolean(filters?.vendorUserId);
    const whereClause: Prisma.OrderWhereInput = {};

    if (filters?.buyerId) {
      whereClause.buyerId = filters.buyerId;
    }

    if (filters?.vendorUserId) {
      whereClause.quote = { vendor: { userId: filters.vendorUserId } };
    }

    if (filters?.status) {
      whereClause.status = filters.status;
    }

    if (filters?.startDate || filters?.endDate) {
      whereClause.createdAt = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate }),
      };
    }

    return this.prisma.order.findMany({
      where: whereClause,
      include: {
        request: { omit: { budgetMin: isVendor, budgetMax: isVendor } },
        quote: {
          include: {
            vendor: filters?.buyerId ? BUYER_VENDOR_VIEW : true,
          },
        },
        buyer: { select: { id: true, name: true, email: !isVendor } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, userId: string, userRole: string) {
    const isVendor = userRole === UserRole.VENDOR;
    const isBuyer = userRole === UserRole.BUYER;
    const isStaff = userRole === UserRole.ADMIN || userRole === UserRole.FINANCE;
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        request: { omit: { budgetMin: isVendor, budgetMax: isVendor } },
        quote: {
          include: {
            vendor: isBuyer ? BUYER_VENDOR_VIEW : true,
            lineItems: true,
          },
        },
        buyer: { select: { id: true, name: true, email: !isVendor } },
        shipments: {
          omit: { pickupAddress: isBuyer },
          include: { events: { select: { status: true, createdAt: true }, orderBy: { createdAt: 'asc' } } },
        },
        payments: {
          omit: { gatewayMetadata: !isStaff, externalReference: !isStaff, idempotencyKey: !isStaff },
          include: {
            refunds: {
              where: { status: { not: RefundStatus.FAILED } },
              select: { id: true, amount: true, status: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        disputes: true,
        events: true,
        // They may name people or hold prices that are not for the vendor
        attachments: isVendor ? false : { orderBy: { createdAt: 'asc' } },
        payout: isBuyer ? false : { select: { amount: true, reference: true, createdAt: true } },
      },
    });

    if (!order) {
      throw new Error(`Order ${id} not found`);
    }

    // Apply permissions based on user role and ownership
    if (userRole !== 'ADMIN' && userRole !== 'FINANCE') {
      if (userRole === 'BUYER' && order.buyerId !== userId) {
        throw new Error('Access denied: Not authorized to view this order');
      }
      
      if (userRole === 'VENDOR' && order.quote.vendor?.userId !== userId) {
        throw new Error('Access denied: Not authorized to view this order');
      }
    }

    return order;
  }

  async assertVendorOwnsOrder(id: string, userId: string) {
    const owned = await this.prisma.order.count({ where: { id, quote: { vendor: { userId } } } });
    if (owned === 0) throw new ForbiddenException('You can only update your own orders');
  }

  async updateStatus(id: string, newStatus: OrderStatus, updatedBy: string, isVendor: boolean) {
    const order = await this.prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      throw new Error(`Order ${id} not found`);
    }

    // Validate status transition
    const validTransitions: readonly OrderStatus[] = orderStatusesByHand(order.status);
    if (!validTransitions.includes(newStatus)) {
      throw new Error(`Invalid status transition from ${order.status} to ${newStatus}`);
    }

    const updatedOrder = await this.prisma.order.update({
      where: { id },
      data: {
        status: newStatus,
        request: { update: { status: REQUEST_STATUS_FOR_ORDER[newStatus] } },
      },
      include: {
        request: { omit: { budgetMin: isVendor, budgetMax: isVendor } },
        quote: {
          include: {
            vendor: true,
          },
        },
        buyer: { select: { id: true, name: true, email: !isVendor } },
      },
    });

    // Log the status change as an order event
    await this.prisma.orderEvent.create({
      data: {
        orderId: id,
        actorId: updatedBy,
        event: `ORDER_STATUS_CHANGED_TO_${newStatus}`,
        metadata: {
          previousStatus: order.status,
          newStatus,
        },
      },
    });

    const events = EVENTS_FOR_ORDER_STATUS[newStatus];
    if (events) await this.prisma.$transaction((tx) => this.notifications.tellAboutOrder(tx, id, events));

    return updatedOrder;
  }

  // Once the buyer has paid, only a refund by Finance can end the order
  async cancelForBuyer(id: string, buyerId: string) {
    const order = await this.prisma.order.findFirst({ where: { id, buyerId }, select: { status: true, requestId: true } });
    if (!order) throw new NotFoundException('Order not found');
    // The buyer may have paid a moment ago
    await this.integrations.checkPendingPayments({ orderId: id });

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, status: { in: [...UNPAID_ORDER_STATUSES] } },
        data: { status: OrderStatus.CANCELLED },
      });
      if (count === 0) {
        throw new BadRequestException('This order can no longer be cancelled here. If you have paid, please write to us under “Messages with Amana”.');
      }
      await tx.request.update({ where: { id: order.requestId }, data: { status: REQUEST_STATUS_FOR_ORDER.CANCELLED } });
      await tx.orderEvent.create({
        data: {
          orderId: id,
          actorId: buyerId,
          event: `ORDER_STATUS_CHANGED_TO_${OrderStatus.CANCELLED}`,
          metadata: { previousStatus: order.status, newStatus: OrderStatus.CANCELLED },
        },
      });
      await this.notifications.tellAboutOrder(tx, id, { vendor: 'ORDER_STOPPED' });
      return { id, status: OrderStatus.CANCELLED };
    });
  }

  async trackFulfillment(id: string, progressData: {
    stage: string;
    status: string;
    notes?: string;
    completedAt?: Date;
  }) {
    const order = await this.prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      throw new Error(`Order ${id} not found`);
    }

    if (UNPAID_ORDER_STATUSES.some((unpaid) => unpaid === order.status)) {
      throw new BadRequestException('The buyer has not paid for this order yet, so work cannot start');
    }

    // Log the fulfillment progress as an order event
    const event = await this.prisma.orderEvent.create({
      data: {
        orderId: id,
        actorId: 'SYSTEM', // Could be updated to actual user ID if triggered by a user
        event: `FULFILLMENT_${progressData.stage.toUpperCase()}`,
        metadata: {
          stage: progressData.stage,
          status: progressData.status,
          notes: progressData.notes,
          completedAt: progressData.completedAt,
        },
      },
    });

    return event;
  }
}
