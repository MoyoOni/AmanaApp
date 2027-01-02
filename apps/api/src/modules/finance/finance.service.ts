import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { keptAmount, refundableAmount, OPEN_DISPUTE_STATUSES } from '@amana/core';
import { lockOrder, lockVendor, PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrderStatus, PaymentStatus, Prisma, RefundStatus, RequestStatus } from '@prisma/client';

const DELIVERED_EVENT = `ORDER_STATUS_CHANGED_TO_${OrderStatus.DELIVERED}`;

const HELD_STATUSES: PaymentStatus[] = [PaymentStatus.PAID, PaymentStatus.IN_ESCROW];
const REFUND_AMOUNTS = { select: { amount: true, status: true } } satisfies Prisma.Payment$refundsArgs;

const PAYOUT_DETAILS = {
  quote: {
    select: {
      vendor: {
        omit: WITH_BANK_DETAILS,
        include: { bankChanges: { select: { confirmedAt: true }, orderBy: { createdAt: 'desc' }, take: 1 } },
      },
    },
  },
  disputes: { select: { status: true, refundTotal: true } },
  events: {
    where: { event: DELIVERED_EVENT },
    select: { actorId: true },
    orderBy: { createdAt: 'desc' },
  },
  payments: {
    where: { type: 'ESCROW', status: { in: HELD_STATUSES } },
    select: { id: true, amount: true, refunds: REFUND_AMOUNTS },
  },
} satisfies Prisma.OrderInclude;

type PayoutOrder = Prisma.OrderGetPayload<{ include: typeof PAYOUT_DETAILS }>;

const NOT_DELIVERED = 'Money can only be released for an order whose delivery is approved';
const NO_BANK_DETAILS = 'The vendor has no complete bank details';

const findApprover = ({ events }: Pick<PayoutOrder, 'events'>) => events[0]?.actorId ?? null;

type PaymentWithRefunds = Parameters<typeof keptAmount>[0];

const sumKept = (payments: PaymentWithRefunds[]) => payments.reduce((sum, payment) => sum + keptAmount(payment), 0);

// What the vendor's money is worked out from: the order total, or what is left of it after refunds
function payableAmount({ totalAmount, payments }: { totalAmount: number; payments: PaymentWithRefunds[] }) {
  const isRefunded = payments.some((payment) => keptAmount(payment) < payment.amount);
  return isRefunded ? Math.min(totalAmount, sumKept(payments)) : totalAmount;
}

// Each dispute's total counts the refunds before it, so the highest one covers them all
const agreedRefund = ({ disputes }: { disputes: { refundTotal: number | null }[] }) =>
  Math.max(0, ...disputes.map(({ refundTotal }) => refundTotal ?? 0));

function findPayoutProblem(order: PayoutOrder): string | null {
  const { vendor } = order.quote;
  if (order.disputes.some(({ status }) => OPEN_DISPUTE_STATUSES.some((open) => open === status))) {
    return 'The dispute on this order is not settled yet';
  }
  if (order.status !== OrderStatus.DELIVERED) return NOT_DELIVERED;
  if (!findApprover(order)) return 'There is no record of who approved this delivery';
  if (order.payments.some(({ refunds }) => refunds.some(({ status }) => status === RefundStatus.PENDING))) {
    return 'A refund on this order is not finished yet';
  }
  const received = order.payments.reduce((sum, { amount }) => sum + amount, 0);
  if (received < order.totalAmount || sumKept(order.payments) > order.totalAmount) {
    return 'The money received does not match the order total';
  }
  if (received - sumKept(order.payments) < agreedRefund(order)) return 'The refund agreed in the dispute has not been made yet';
  if (!vendor?.bankName || !vendor.bankAccountNo || !vendor.bankAccountName) return NO_BANK_DETAILS;
  if (!vendor.bankChanges[0]?.confirmedAt) return 'Finance has not confirmed the vendor’s bank details yet';
  return null;
}

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * F3: Amana's fee. The same for every category for now (D-04).
   */
  getFeeStructure() {
    return { commissionPercentage: 0.05, flatFeeNgn: 0 };
  }

  /**
   * Calculates the exact split between Amana's revenue and the Vendor's net payout.
   */
  calculateOrderFees(grossAmount: number) {
    const { commissionPercentage, flatFeeNgn } = this.getFeeStructure();
    
    // Amounts are kept in whole naira
    const amanaFee = Math.round(grossAmount * commissionPercentage) + flatFeeNgn;
    const netVendorPayout = grossAmount - amanaFee;
    
    return {
      grossAmount,
      amanaFee,
      netVendorPayout: netVendorPayout > 0 ? netVendorPayout : 0,
      commissionPercentage: `${(commissionPercentage * 100).toFixed(1)}%`,
      flatFeeNgn
    };
  }

  /**
   * F6: Vendor payout process.
   * Lists the delivered orders whose vendor has not been paid, with what still stands in the way.
   */
  async getPayoutsDue() {
    const orders = await this.prisma.order.findMany({
      where: { status: OrderStatus.DELIVERED },
      include: PAYOUT_DETAILS,
      orderBy: { updatedAt: 'asc' },
    });
    return orders.map((order) => {
      const { vendor } = order.quote;
      return {
        orderId: order.id,
        number: order.number,
        currency: order.currency,
        vendorName: vendor?.legalName ?? null,
        bankDetails: vendor && { bankName: vendor.bankName, accountNo: vendor.bankAccountNo, accountName: vendor.bankAccountName },
        ...this.calculateOrderFees(payableAmount(order)),
        orderTotal: order.totalAmount,
        approvedById: findApprover(order),
        problem: findPayoutProblem(order),
      };
    });
  }

  /**
   * Records the bank transfer Finance has made, and closes the order.
   * All checks are repeated here, because the list may be out of date.
   */
  async releasePayout(orderId: string, reference: string, releasedById: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // So that a refund cannot start while the money is being released
        await lockOrder(tx, orderId);
        const assigned = await tx.order.findUnique({ where: { id: orderId }, select: { quote: { select: { vendorId: true } } } });
        // Nor may the bank details change
        if (assigned?.quote.vendorId) await lockVendor(tx, assigned.quote.vendorId);
        const order = await tx.order.findUnique({ where: { id: orderId }, include: PAYOUT_DETAILS });
        if (!order) throw new NotFoundException('Order not found');
        const problem = findPayoutProblem(order);
        if (problem) throw new BadRequestException(problem);
        if (findApprover(order) === releasedById) {
          throw new ForbiddenException('You approved this delivery, so someone else must release the money');
        }
        const { vendor } = order.quote;
        if (!vendor?.bankName || !vendor.bankAccountNo || !vendor.bankAccountName) throw new BadRequestException(NO_BANK_DETAILS);

        // Conditional, so that a second release or a dispute at the same moment cannot slip through
        const closed = await tx.order.updateMany({
          where: { id: orderId, status: OrderStatus.DELIVERED, disputes: { none: { status: { in: [...OPEN_DISPUTE_STATUSES] } } } },
          data: { status: OrderStatus.CLOSED },
        });
        if (closed.count === 0) throw new BadRequestException(NOT_DELIVERED);

        const { amanaFee, netVendorPayout } = this.calculateOrderFees(payableAmount(order));
        const payout = await tx.payout.create({
          data: {
            orderId,
            vendorId: vendor.id,
            amount: netVendorPayout,
            fee: amanaFee,
            currency: order.currency,
            reference,
            bankName: vendor.bankName,
            bankAccountNo: vendor.bankAccountNo,
            bankAccountName: vendor.bankAccountName,
            releasedById,
          },
        });
        await tx.payment.updateMany({
          where: { id: { in: order.payments.map(({ id }) => id) } },
          data: { status: PaymentStatus.SETTLED },
        });
        await tx.request.update({ where: { id: order.requestId }, data: { status: RequestStatus.CLOSED } });
        await tx.orderEvent.create({
          data: {
            orderId,
            actorId: releasedById,
            event: `ORDER_STATUS_CHANGED_TO_${OrderStatus.CLOSED}`,
            metadata: { previousStatus: OrderStatus.DELIVERED, newStatus: OrderStatus.CLOSED, payoutId: payout.id },
          },
        });
        await this.notifications.tellAboutOrder(tx, orderId, { vendor: 'VENDOR_PAID' });
        return payout;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('This order is already paid out, or this transfer reference is used for another order');
      }
      throw error;
    }
  }

  async getRecentPayments(status?: PaymentStatus, orderNumber?: number) {
    const payments = await this.prisma.payment.findMany({
      where: { status, order: { number: orderNumber } },
      // Gateway metadata can hold the buyer's phone number
      omit: { gatewayMetadata: true, idempotencyKey: true },
      include: {
        order: { select: { number: true, payout: { select: { id: true } }, disputes: { select: { refundTotal: true } } } },
        refunds: {
          select: { id: true, amount: true, reason: true, status: true, createdAt: true, requestedBy: { select: { name: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return payments.map(({ order: { disputes, ...order }, ...payment }) => {
      const started = payment.amount - refundableAmount(payment);
      const isHeld = HELD_STATUSES.includes(payment.status);
      return { ...payment, order, refundDue: isHeld ? Math.max(0, agreedRefund({ disputes }) - started) : 0 };
    });
  }

  async getEscrowTotals() {
    const groups = await this.prisma.payment.groupBy({
      by: ['status', 'currency'],
      where: { type: 'ESCROW' },
      _sum: { amount: true },
      _count: true,
    });
    const totals = groups.map(({ status, currency, _sum, _count }) => ({ status, currency, amount: _sum.amount ?? 0, count: _count }));

    // A payment that is refunded in part keeps its status, so the money that went back is moved here
    const partRefunds = await this.prisma.refund.findMany({
      where: { status: RefundStatus.PROCESSED, payment: { type: 'ESCROW', status: { not: PaymentStatus.REFUNDED } } },
      select: { amount: true, payment: { select: { status: true, currency: true } } },
    });
    for (const { amount, payment } of partRefunds) {
      const find = (status: PaymentStatus) => totals.find((total) => total.status === status && total.currency === payment.currency);
      const from = find(payment.status);
      if (from) from.amount -= amount;
      const refunded = find(PaymentStatus.REFUNDED);
      if (refunded) refunded.amount += amount;
      else totals.push({ status: PaymentStatus.REFUNDED, currency: payment.currency, amount, count: 0 });
    }
    return totals;
  }

  /**
   * F7: CSV export for Finance verified with correct data.
   * Generates a strict reconciliation sheet for the ops team.
   */
  async generateReconciliationCsv(startDate: Date, endDate: Date): Promise<string> {
    const orders = await this.prisma.order.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
      },
      include: { request: true, quote: { include: { vendor: true } }, payments: { select: { amount: true, refunds: REFUND_AMOUNTS }, where: { status: { in: [...HELD_STATUSES, PaymentStatus.SETTLED, PaymentStatus.REFUNDED] } } } }
    });

    let csv = 'OrderID,Date,Category,Vendor,GrossAmount,AmanaFee,NetPayout,Status,Refunded\n';
    
    for (const order of orders) {
      const category = order.request?.category || 'UNKNOWN';
      const vendorName = order.quote.vendor?.legalName ? `"${order.quote.vendor.legalName}"` : 'Unknown';
      const breakdown = this.calculateOrderFees(payableAmount(order));
      const refunded = order.payments.reduce((sum, payment) => sum + payment.amount - keptAmount(payment), 0);
      
      csv += `${order.id},${order.createdAt.toISOString()},${category},${vendorName},${order.totalAmount},${breakdown.amanaFee},${breakdown.netVendorPayout},${order.status},${refunded}\n`;
    }
    
    return csv;
  }
}