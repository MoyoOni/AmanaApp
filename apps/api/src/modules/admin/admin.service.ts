import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';
import { OPEN_QUOTE_STATUSES, ORDER_STATUS_TRANSITIONS, REQUEST_STATUS_FOR_ORDER } from '@amana/core';
import { SUBMITTED_REQUESTS } from '../requests/submitted-requests';
import {
  Prisma, RequestStatus, QuoteStatus, VendorStatus, VendorTier,
  OrderStatus, ProcurementCategory, UserRole, Vendor,
} from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    const [totalRequests, pendingQuotes, activeVendors, totalOrders] = await Promise.all([
      this.prisma.request.count({ where: SUBMITTED_REQUESTS }),
      this.prisma.quote.count({ where: { status: QuoteStatus.SENT } }),
      this.prisma.vendor.count({ where: { status: VendorStatus.APPROVED } }),
      this.prisma.order.count(),
    ]);
    return { totalRequests, pendingQuotes, activeVendors, totalOrders };
  }

  async getRecentRequests(limit = 5) {
    return this.prisma.request.findMany({
      where: SUBMITTED_REQUESTS,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { buyer: { select: { name: true, email: true } } },
    });
  }

  async getAllRequests(filter: { status?: string; category?: string } = {}) {
    return this.prisma.request.findMany({
      where: {
        AND: SUBMITTED_REQUESTS,
        ...(filter.status && { status: filter.status as RequestStatus }),
        ...(filter.category && { category: filter.category as ProcurementCategory }),
      },
      include: { buyer: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateRequestStatus(requestId: string, status: string) {
    if (status === RequestStatus.DRAFT) throw new BadRequestException('A submitted request cannot go back to draft');

    const { count } = await this.prisma.request.updateMany({
      where: { id: requestId, ...SUBMITTED_REQUESTS },
      data: { status: status as RequestStatus },
    });
    if (count === 0) throw new NotFoundException('Request not found');
    return this.prisma.request.findUnique({ where: { id: requestId } });
  }

  async getAllQuotes(filter: { status?: string; vendor?: string } = {}) {
    return this.prisma.quote.findMany({
      where: {
        ...(filter.status && { status: filter.status as QuoteStatus }),
        ...(filter.vendor && {
          vendor: { legalName: { contains: filter.vendor, mode: 'insensitive' } },
        }),
      },
      omit: { rejectionReason: false },
      include: {
        request: { include: { buyer: { select: { name: true } } } },
        vendor: { select: { legalName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateQuoteStatus(quoteId: string, status: string) {
    if (status === QuoteStatus.APPROVED) {
      throw new BadRequestException('Only the buyer can approve a quote, because approval creates the order');
    }

    const updated = await this.prisma.quote.updateMany({
      where: { id: quoteId, status: { in: [...OPEN_QUOTE_STATUSES] } },
      data: { status: status as QuoteStatus },
    });
    const quote = await this.prisma.quote.findUnique({ where: { id: quoteId } });
    if (!quote) throw new NotFoundException('Quote not found');
    if (updated.count === 0) {
      throw new BadRequestException(`This quote is ${quote.status} and can no longer be changed`);
    }
    return quote;
  }

  async getAllVendors(filter: { status?: string; tier?: string; category?: string } = {}) {
    return this.prisma.vendor.findMany({
      omit: WITH_BANK_DETAILS,
      where: {
        ...(filter.status && { status: filter.status as VendorStatus }),
        ...(filter.tier && { tier: filter.tier as VendorTier }),
        ...(filter.category && { categories: { has: filter.category as ProcurementCategory } }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateVendorStatus(vendorId: string, status: string, updatedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.update({
        where: { id: vendorId },
        data: { status: status as VendorStatus },
      });
      await this.grantVendorRole(tx, vendor, updatedBy);
      return vendor;
    });
  }

  private async grantVendorRole(
    tx: Pick<Prisma.TransactionClient, 'auditLog'> & { user: Pick<Prisma.TransactionClient['user'], 'updateMany'> },
    vendor: Vendor,
    updatedBy: string,
  ) {
    if (vendor.status !== VendorStatus.APPROVED || !vendor.userId) return;

    // Only buyers are converted, so approval can never replace an agent or staff role
    const { count } = await tx.user.updateMany({
      where: { id: vendor.userId, role: UserRole.BUYER },
      data: { role: UserRole.VENDOR },
    });
    if (count === 0) return;

    await tx.auditLog.create({
      data: {
        actorId: updatedBy,
        action: 'GRANT_VENDOR_ROLE',
        resource: 'USER',
        resourceId: vendor.userId,
        metadata: { vendorId: vendor.id },
      },
    });
  }

  async linkVendorUser(vendorId: string, userId: string, updatedBy: string) {
    if (!userId) throw new BadRequestException('userId is required');

    const [vendor, user] = await Promise.all([
      this.prisma.vendor.findUnique({ where: { id: vendorId } }),
      this.prisma.user.findUnique({ where: { id: userId }, include: { vendorProfile: true } }),
    ]);
    if (!vendor) throw new NotFoundException('Vendor not found');
    if (user?.role !== UserRole.VENDOR && user?.role !== UserRole.BUYER) {
      throw new BadRequestException('The user must be a buyer or vendor');
    }
    if (user.vendorProfile && user.vendorProfile.id !== vendorId) {
      throw new ConflictException('This user is already linked to another vendor');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedVendor = await tx.vendor.update({ where: { id: vendorId }, data: { userId } });
      await tx.auditLog.create({
        data: {
          actorId: updatedBy,
          action: 'LINK_VENDOR_USER',
          resource: 'VENDOR',
          resourceId: vendorId,
          metadata: { previousUserId: vendor.userId, newUserId: userId },
        },
      });
      await this.grantVendorRole(tx, updatedVendor, updatedBy);
      return updatedVendor;
    });
  }

  async getAllOrders(filter: { status?: string } = {}) {
    const orders = await this.prisma.order.findMany({
      where: {
        ...(filter.status && { status: filter.status as OrderStatus }),
      },
      include: {
        request: true,
        // Vendor reached through Quote since Order has no direct vendorId
        quote: { include: { vendor: { select: { legalName: true } } } },
        buyer: { select: { name: true } },
        payments: { select: { status: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        messages: { where: { readAt: null }, select: { senderId: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return orders.map(({ messages, ...order }) => ({
      ...order,
      unreadMessages: messages.filter(({ senderId }) => senderId === order.buyerId).length,
    }));
  }

  async updateOrderStatus(orderId: string, status: string, updatedBy: string) {
    // Payout eligibility reads this history, so the change and its event must succeed together
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      const nextStatuses: readonly string[] = ORDER_STATUS_TRANSITIONS[order.status];
      if (!nextStatuses.includes(status)) {
        throw new BadRequestException(`An order cannot move from ${order.status} to ${status}`);
      }
      const newStatus = status as OrderStatus;
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: newStatus, request: { update: { status: REQUEST_STATUS_FOR_ORDER[newStatus] } } },
      });
      await tx.orderEvent.create({
        data: {
          orderId,
          actorId: updatedBy,
          event: `ORDER_STATUS_CHANGED_TO_${updatedOrder.status}`,
          metadata: { previousStatus: order.status, newStatus: updatedOrder.status },
        },
      });
      return updatedOrder;
    });
  }

  async getReportsOverview() {
    const [
      totalGMVResult,
      totalOrders,
      activeVendors,
      avgResponseTimeResult,
      disputedOrders,
      topBuyers,
      topVendorQuotes,
    ] = await Promise.all([
      this.prisma.order.aggregate({ _sum: { totalAmount: true } }),
      this.prisma.order.count(),
      this.prisma.vendor.count({ where: { status: VendorStatus.APPROVED } }),
      this.prisma.$queryRaw<{ avg_response_time: number }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM (q."createdAt" - r."createdAt"))) / 3600 AS avg_response_time
        FROM "requests" r
        JOIN "quotes" q ON r."id" = q."requestId"
        WHERE r."status" != 'DRAFT'
      `,
      this.prisma.order.count({ where: { status: OrderStatus.DISPUTED } }),
      this.prisma.order.groupBy({
        by: ['buyerId'],
        _count: { id: true },
        _sum: { totalAmount: true },
        orderBy: { _count: { id: 'desc' } },
        take: 3,
      }),
      // Vendor orders reached through Quote (Order has no vendorId)
      this.prisma.quote.groupBy({
        by: ['vendorId'],
        where: { order: { isNot: null }, vendorId: { not: null } },
        _count: { id: true },
        _sum: { totalAmount: true },
        orderBy: { _count: { id: 'desc' } },
        take: 3,
      }),
    ]);

    const totalGMV = totalGMVResult._sum.totalAmount ?? 0;
    const avgResponseTime = avgResponseTimeResult[0]?.avg_response_time ?? 0;
    const disputeRate = totalOrders > 0 ? (disputedOrders / totalOrders) * 100 : 0;

    const topBuyersWithNames = await Promise.all(
      topBuyers.map(async (b) => {
        const buyer = await this.prisma.user.findUnique({
          where: { id: b.buyerId },
          select: { name: true },
        });
        return {
          name: buyer?.name ?? 'Unknown',
          orders: b._count.id,
          gmv: b._sum.totalAmount ?? 0,
        };
      }),
    );

    const topVendorsWithNames = await Promise.all(
      topVendorQuotes
        .filter((v): v is typeof v & { vendorId: string } => v.vendorId !== null)
        .map(async (v) => {
          const vendor = await this.prisma.vendor.findUnique({
            where: { id: v.vendorId },
            select: { legalName: true },
          });
          return {
            name: vendor?.legalName ?? 'Unknown',
            orders: v._count.id,
            gmv: v._sum.totalAmount ?? 0,
          };
        }),
    );

    return {
      totalGMV,
      totalOrders,
      activeVendors,
      avgResponseTime: `${Math.round(avgResponseTime)} hours`,
      disputeRate: `${disputeRate.toFixed(1)}%`,
      topBuyers: topBuyersWithNames,
      topVendors: topVendorsWithNames,
    };
  }
}
