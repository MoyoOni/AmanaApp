import { Injectable } from '@nestjs/common';
import { keptAmount } from '@amana/core';
import { PrismaService } from '../../db/prisma.service';
import { PaymentStatus } from '@prisma/client';
import { SUBMITTED_REQUESTS } from '../requests/submitted-requests';

@Injectable()
export class ReportingService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      totalRequests,
      totalQuotes,
      totalOrders,
      totalPayments,
      totalVendors,
      totalBuyers,
    ] = await Promise.all([
      this.prisma.request.count({ where: SUBMITTED_REQUESTS }),
      this.prisma.quote.count(),
      this.prisma.order.count(),
      this.prisma.payment.count(),
      this.prisma.vendor.count(),
      this.prisma.user.count({ where: { role: 'BUYER' } }),
    ]);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [recentRequests, recentOrders, recentPayments] = await Promise.all([
      this.prisma.request.count({ where: { ...SUBMITTED_REQUESTS, createdAt: { gte: thirtyDaysAgo } } }),
      this.prisma.order.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
      this.prisma.payment.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
    ]);

    const [requestBreakdown, quoteBreakdown, orderBreakdown, vendorBreakdown] = await Promise.all([
      this.prisma.request.groupBy({ by: ['status'], where: SUBMITTED_REQUESTS, _count: true }),
      this.prisma.quote.groupBy({ by: ['status'], _count: true }),
      this.prisma.order.groupBy({ by: ['status'], _count: true }),
      this.prisma.vendor.groupBy({ by: ['status'], _count: true }),
    ]);

    return {
      total: { requests: totalRequests, quotes: totalQuotes, orders: totalOrders, payments: totalPayments, vendors: totalVendors, buyers: totalBuyers },
      recent: { requests: recentRequests, orders: recentOrders, payments: recentPayments },
      breakdowns: { requests: requestBreakdown, quotes: quoteBreakdown, orders: orderBreakdown, vendors: vendorBreakdown },
    };
  }

  async getRequestsReport(fromDate?: Date, toDate?: Date) {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) dateFilter.gte = fromDate;
    if (toDate) dateFilter.lte = toDate;

    return this.prisma.request.findMany({
      where: { ...SUBMITTED_REQUESTS, ...(Object.keys(dateFilter).length && { createdAt: dateFilter }) },
      include: { buyer: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrdersReport(fromDate?: Date, toDate?: Date) {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) dateFilter.gte = fromDate;
    if (toDate) dateFilter.lte = toDate;

    const orders = await this.prisma.order.findMany({
      where: Object.keys(dateFilter).length ? { createdAt: dateFilter } : {},
      include: {
        request: true,
        quote: true,
        buyer: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalValue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    return { orders, totalValue, count: orders.length };
  }

  async getRevenueReport(fromDate?: Date, toDate?: Date) {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) {
      dateFilter.gte = fromDate;
    }
    if (toDate) {
      dateFilter.lte = toDate;
    }
    if (!fromDate && !toDate) {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      dateFilter.gte = thirtyDaysAgo;
    }

    const payments = await this.prisma.payment.findMany({
      where: {
        status: { in: [PaymentStatus.PAID, PaymentStatus.SETTLED] },
        createdAt: dateFilter,
      },
      include: { order: true, refunds: { select: { amount: true, status: true } } },
    });

    const dailyRevenue = payments.reduce((acc: Record<string, number>, payment) => {
      const date = payment.createdAt.toISOString().split('T')[0] ?? '';
      acc[date] = (acc[date] ?? 0) + keptAmount(payment);
      return acc;
    }, {});

    const totalRevenue = payments.reduce((sum, payment) => sum + keptAmount(payment), 0);
    return { totalRevenue, dailyRevenue, payments, count: payments.length };
  }

  async getVendorPerformanceReport(fromDate?: Date, toDate?: Date) {
    const orderDateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) orderDateFilter.gte = fromDate;
    if (toDate) orderDateFilter.lte = toDate;

    const vendors = await this.prisma.vendor.findMany({
      include: {
        quotes: {
          where: Object.keys(orderDateFilter).length
            ? { order: { createdAt: orderDateFilter } }
            : undefined,
          include: {
            order: {
              include: { payments: true },
            },
          },
        },
      },
    });

    return vendors.map(vendor => {
      const quotesWithOrders = vendor.quotes.filter(q => q.order !== null);
      const totalOrders = quotesWithOrders.length;
      const totalRevenue = quotesWithOrders.reduce((sum, q) => {
        return sum + (q.order?.payments.reduce((pSum, p) => pSum + p.amount, 0) ?? 0);
      }, 0);
      const totalQuotes = vendor.quotes.length;
      const quoteConversionRate = totalQuotes > 0 ? (totalOrders / totalQuotes) * 100 : 0;

      return {
        id: vendor.id,
        legalName: vendor.legalName,
        contactName: vendor.contactName,
        status: vendor.status,
        totalOrders,
        totalRevenue,
        totalQuotes,
        quoteConversionRate: parseFloat(quoteConversionRate.toFixed(2)),
      };
    });
  }

  async getDisputeReport(fromDate?: Date, toDate?: Date) {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) dateFilter.gte = fromDate;
    if (toDate) dateFilter.lte = toDate;

    const disputes = await this.prisma.dispute.findMany({
      where: Object.keys(dateFilter).length ? { createdAt: dateFilter } : {},
      include: {
        order: {
          include: { buyer: true },
        },
        raisedBy: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const byStatus = disputes.reduce((acc: Record<string, number>, dispute) => {
      acc[dispute.status] = (acc[dispute.status] ?? 0) + 1;
      return acc;
    }, {});

    const byType = disputes.reduce((acc: Record<string, number>, dispute) => {
      acc[dispute.type] = (acc[dispute.type] ?? 0) + 1;
      return acc;
    }, {});

    return { disputes, byStatus, byType, count: disputes.length };
  }

  async getTopCategoriesReport(fromDate?: Date, toDate?: Date) {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) dateFilter.gte = fromDate;
    if (toDate) dateFilter.lte = toDate;

    const requests = await this.prisma.request.findMany({
      where: { ...SUBMITTED_REQUESTS, ...(Object.keys(dateFilter).length && { createdAt: dateFilter }) },
      select: { category: true },
    });

    const categoryCount = requests.reduce((acc: Record<string, number>, req) => {
      acc[req.category] = (acc[req.category] ?? 0) + 1;
      return acc;
    }, {});

    return Object.entries(categoryCount)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }
}
