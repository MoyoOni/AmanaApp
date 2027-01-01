import { ForbiddenException, Injectable } from '@nestjs/common';
import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { OrderStatus, Prisma, UserRole } from '@prisma/client';

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async createFromQuote(quoteId: string, buyerId: string) {
    // Get the quote to base the order on
    const quote = await this.prisma.quote.findUnique({
      where: { id: quoteId },
      include: {
        request: true,
        vendor: true,
      },
    });

    if (!quote) {
      throw new Error(`Quote ${quoteId} not found`);
    }

    if (!quote.vendorId) {
      throw new Error(`Quote ${quoteId} does not have an assigned vendor`);
    }

    // Create the order based on the quote
    const order = await this.prisma.order.create({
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

    return order;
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
        shipments: { omit: { pickupAddress: isBuyer } },
        payments: true,
        disputes: true,
        events: true,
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
    const validTransitions = this.getValidStatusTransitions(order.status);
    if (!validTransitions.includes(newStatus)) {
      throw new Error(`Invalid status transition from ${order.status} to ${newStatus}`);
    }

    const updatedOrder = await this.prisma.order.update({
      where: { id },
      data: {
        status: newStatus,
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

    return updatedOrder;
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

  private getValidStatusTransitions(currentStatus: OrderStatus): OrderStatus[] {
    switch (currentStatus) {
      case 'CONFIRMED':
        return ['PENDING_PAYMENT', 'CANCELLED'];
      case 'PENDING_PAYMENT':
        return ['PAID', 'CANCELLED'];
      case 'PAID':
        return ['IN_FULFILMENT', 'CANCELLED'];
      case 'IN_FULFILMENT':
        return ['DELIVERED', 'CANCELLED'];
      case 'DELIVERED':
        return ['CLOSED', 'DISPUTED'];
      case 'DISPUTED':
        return ['CLOSED', 'CANCELLED'];
      case 'CLOSED':
        return ['REFUNDED']; // In case of post-completion return
      case 'CANCELLED':
      case 'REFUNDED':
        return []; // Terminal states
      default:
        return [];
    }
  }
}