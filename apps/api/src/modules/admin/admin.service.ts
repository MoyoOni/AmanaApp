import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';
import { DELIVERY_PROOF_TYPES, orderStatusesByHand, QUOTE_STAFF_STEPS, REQUEST_STAFF_STEPS, REQUEST_STATUS_FOR_ORDER } from '@amana/core';
import { EVENTS_FOR_ORDER_STATUS, NotificationsService } from '../notifications/notifications.service';
import { VettingService } from '../vendors/vetting.service';
import { SUBMITTED_REQUESTS } from '../requests/submitted-requests';
import type { ListOrdersDto, ListQuotesDto, ListRequestsDto, ListVendorsDto } from './dto/list-query.dto';
import {
  Prisma, RequestStatus, QuoteStatus, VendorStatus,
  OrderStatus, PaymentStatus, ShipmentStatus, UserRole, Vendor,
} from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly vetting: VettingService,
  ) {}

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

  async getAllRequests({ page, limit, ...filter }: ListRequestsDto) {
    const where: Prisma.RequestWhereInput = {
      AND: SUBMITTED_REQUESTS,
      ...(filter.status && { status: filter.status }),
      ...(filter.category && { category: filter.category }),
    };
    const [data, total] = await Promise.all([
      this.prisma.request.findMany({
        where,
        include: { buyer: { select: { name: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.request.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async updateRequestStatus(requestId: string, status: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.request.findFirst({ where: { id: requestId, AND: SUBMITTED_REQUESTS }, select: { status: true } });
      if (!request) throw new NotFoundException('Request not found');
      const nextStatuses: readonly string[] = REQUEST_STAFF_STEPS[request.status];
      // Conditional, so that a change made at the same moment is not overwritten
      const { count } = nextStatuses.includes(status)
        ? await tx.request.updateMany({ where: { id: requestId, status: request.status }, data: { status: status as RequestStatus } })
        : { count: 0 };
      if (count === 0) throw new BadRequestException(`A request cannot be moved from ${request.status} to ${status}`);
      await tx.statusChange.create({ data: { requestId, actorId, fromStatus: request.status, toStatus: status } });
      return tx.request.findUnique({ where: { id: requestId } });
    });
  }

  async getAllQuotes({ page, limit, ...filter }: ListQuotesDto) {
    const where: Prisma.QuoteWhereInput = {
      ...(filter.status && { status: filter.status }),
      ...(filter.vendor && {
        vendor: { legalName: { contains: filter.vendor, mode: 'insensitive' } },
      }),
    };
    const [data, total] = await Promise.all([
      this.prisma.quote.findMany({
        where,
        omit: { rejectionReason: false, changeRequest: false },
        include: {
          request: { include: { buyer: { select: { name: true } } } },
          vendor: { select: { legalName: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.quote.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async updateQuoteStatus(quoteId: string, status: string, actorId: string) {
    if (status === QuoteStatus.APPROVED) {
      throw new BadRequestException('Only the buyer can approve a quote, because approval creates the order');
    }

    return this.prisma.$transaction(async (tx) => {
      const quote = await tx.quote.findUnique({ where: { id: quoteId }, select: { status: true, requestId: true, vendorId: true } });
      if (!quote) throw new NotFoundException('Quote not found');
      const nextStatuses: readonly string[] = QUOTE_STAFF_STEPS[quote.status];
      const { count } = nextStatuses.includes(status)
        ? await tx.quote.updateMany({
            where: { id: quoteId, status: quote.status },
            data: {
              status: status as QuoteStatus,
              // Back with the vendor, so Amana must look at it again before the buyer does
              ...(status === QuoteStatus.DRAFT && { sharedAt: null, isRecommended: false }),
            },
          })
        : { count: 0 };
      if (count === 0) throw new BadRequestException(`A quote cannot be moved from ${quote.status} to ${status}`);
      await tx.statusChange.create({
        data: { requestId: quote.requestId, quoteId, actorId, fromStatus: quote.status, toStatus: status },
      });
      if (status === QuoteStatus.DRAFT && quote.vendorId) {
        await this.notifications.tellVendor(tx, quote.vendorId, 'QUOTE_RETURNED', `/vendor/quotes/${quoteId}`);
      }
      return tx.quote.findUnique({ where: { id: quoteId } });
    });
  }

  async getAllVendors({ page, limit, ...filter }: ListVendorsDto) {
    const where: Prisma.VendorWhereInput = {
      ...(filter.status && { status: filter.status }),
      ...(filter.tier && { tier: filter.tier }),
      ...(filter.category && { categories: { has: filter.category } }),
    };
    const [data, total] = await Promise.all([
      this.prisma.vendor.findMany({
        omit: WITH_BANK_DETAILS,
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.vendor.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async updateVendorStatus(vendorId: string, status: string, updatedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      if (status === VendorStatus.APPROVED) await this.vetting.assertReadyForApproval(tx, vendorId);
      const vendor = await tx.vendor.update({
        where: { id: vendorId },
        data: { status: status as VendorStatus, ...(status === VendorStatus.APPROVED && { vettingNote: null }) },
      });
      await this.grantVendorRole(tx, vendor, updatedBy);
      if (status === VendorStatus.APPROVED) await this.notifications.tellVendor(tx, vendorId, 'VENDOR_APPROVED', '/apply');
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

  async getAllOrders({ page, limit, ...filter }: ListOrdersDto) {
    const where: Prisma.OrderWhereInput = {
      ...(filter.status && { status: filter.status }),
      AND: [
        ...(filter.paymentStatus ? [{ id: { in: await this.ordersWithLatestPayment(filter.paymentStatus) } }] : []),
        ...(filter.unread ? [{ id: { in: await this.ordersWithUnreadMessages() } }] : []),
      ],
    };
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: {
          request: true,
          // Vendor reached through Quote since Order has no direct vendorId
          quote: { include: { vendor: { select: { legalName: true } } } },
          buyer: { select: { name: true } },
          payments: { select: { status: true }, orderBy: { createdAt: 'desc' }, take: 1 },
          messages: { where: { readAt: null }, select: { senderId: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    const data = orders.map(({ messages, ...order }) => ({
      ...order,
      unreadMessages: messages.filter(({ senderId }) => senderId === order.buyerId).length,
    }));
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  // The list shows only the latest payment of each order, so the filter must look at that one too
  private async ordersWithLatestPayment(status: PaymentStatus) {
    const rows = await this.prisma.$queryRaw<{ orderId: string }[]>`
      SELECT "orderId" FROM (
        SELECT DISTINCT ON ("orderId") "orderId", "status" FROM "payments" ORDER BY "orderId", "createdAt" DESC
      ) AS "latest"
      WHERE "status" = ${status}::"PaymentStatus"
    `;
    return rows.map(({ orderId }) => orderId);
  }

  private async ordersWithUnreadMessages() {
    const rows = await this.prisma.$queryRaw<{ orderId: string }[]>`
      SELECT DISTINCT m."orderId" FROM "messages" m
      JOIN "orders" o ON o."id" = m."orderId"
      WHERE m."readAt" IS NULL AND m."senderId" = o."buyerId"
    `;
    return rows.map(({ orderId }) => orderId);
  }

  async updateOrderStatus(orderId: string, status: string, updatedBy: string) {
    // Payout eligibility reads this history, so the change and its event must succeed together
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      const nextStatuses: readonly string[] = orderStatusesByHand(order.status);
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
      const events = EVENTS_FOR_ORDER_STATUS[newStatus];
      if (events) await this.notifications.tellAboutOrder(tx, orderId, events);
      return updatedOrder;
    });
  }

  // Money can be released once an order is Delivered, so staff must point to the proof
  async approveDelivery(orderId: string, fileIds: string[], actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: orderId, status: OrderStatus.IN_FULFILMENT },
        data: { status: OrderStatus.DELIVERED },
      });
      if (count === 0) throw new BadRequestException('Only an order that is in fulfilment can be approved as delivered');

      const proof = await tx.attachment.updateMany({
        where: { id: { in: fileIds }, orderId, fileType: { in: [...DELIVERY_PROOF_TYPES] } },
        data: { isDeliveryProof: true },
      });
      if (proof.count !== fileIds.length) {
        throw new BadRequestException('Choose photos or signed delivery notes from the documents of this order');
      }

      const arrived = await tx.shipment.updateMany({
        where: { orderId, status: ShipmentStatus.DELIVERED },
        data: { verifiedAt: new Date(), verifiedBy: actorId },
      });
      await tx.orderEvent.create({
        data: {
          orderId,
          actorId,
          event: `ORDER_STATUS_CHANGED_TO_${OrderStatus.DELIVERED}`,
          metadata: { previousStatus: OrderStatus.IN_FULFILMENT, newStatus: OrderStatus.DELIVERED, fileIds },
        },
      });
      await this.notifications.tellAboutOrder(tx, orderId, {
        // The buyer already heard about a delivery that was tracked
        buyer: arrived.count === 0 ? 'DELIVERY_COMPLETED' : undefined,
        vendor: 'DELIVERY_APPROVED',
      });
      return tx.order.update({ where: { id: orderId }, data: { request: { update: { status: RequestStatus.DELIVERED } } } });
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
      // Also those settled since, whose orders have moved on
      this.prisma.order.count({ where: { disputes: { some: {} } } }),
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
