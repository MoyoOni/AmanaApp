import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OrderStatus, PaymentStatus, Prisma, RefundStatus } from '@prisma/client';
import { keptAmount, OPEN_DISPUTE_STATUSES, refundableAmount, REQUEST_STATUS_FOR_ORDER } from '@amana/core';
import { isAxiosError } from 'axios';
import { z } from 'zod';

import { lockOrder, PrismaService } from '../../db/prisma.service';

import { NotificationsService } from '../notifications/notifications.service';
import { IntegrationsService } from './integrations.service';

const PAYSTACK_REFUNDS = 'https://api.paystack.co/refund';
const KOBO_PER_NAIRA = 100;
const LIST_SIZE = 100;
// How long a refund may be missing from Paystack's list before we accept that it never arrived
const ARRIVAL_MS = 60 * 60 * 1000;

const HELD_STATUSES: PaymentStatus[] = [PaymentStatus.PAID, PaymentStatus.IN_ESCROW];
const BEFORE_DELIVERY: OrderStatus[] = [OrderStatus.CONFIRMED, OrderStatus.PENDING_PAYMENT, OrderStatus.PAID, OrderStatus.IN_FULFILMENT];

const idSchema = z.union([z.number(), z.string()]).transform(String);
const refundSchema = z.object({ id: idSchema, status: z.string() });
const replySchema = z.object({ data: refundSchema });
const listSchema = z.object({
  data: z.array(refundSchema.extend({ amount: z.coerce.number(), transaction: z.union([idSchema, z.object({ id: idSchema }).transform(({ id }) => id)]) })),
});
const transactionSchema = z.object({ transactionId: z.string() });
const refundEventSchema = z.object({ event: z.string().startsWith('refund.') });
// Paystack's examples place the payment's reference in two different ways
const referenceSchema = z.union([
  z.object({ data: z.object({ transaction_reference: z.string() }) }).transform(({ data }) => data.transaction_reference),
  z.object({ data: z.object({ transaction: z.object({ reference: z.string() }) }) }).transform(({ data }) => data.transaction.reference),
]);

type PaystackRefund = z.infer<typeof refundSchema>;

// A refusal means that no money moved. Anything else, such as no answer, leaves that open.
function isRefusal(error: unknown) {
  const cause = error instanceof HttpException ? error.cause : error;
  const status = isAxiosError(cause) ? cause.response?.status : undefined;
  return status !== undefined && status >= 400 && status < 500 && status !== 408;
}

function toStatus(paystackStatus: string): RefundStatus {
  if (paystackStatus === 'processed') return RefundStatus.PROCESSED;
  if (paystackStatus === 'failed') return RefundStatus.FAILED;
  return RefundStatus.PENDING;
}

@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly notifications: NotificationsService,
  ) {}

  async requestRefund({ paymentId, amount, reason }: { paymentId: string; amount: number; reason: string }, requestedById: string) {
    this.requireKey();
    const { refund, reference } = await this.saveRequest(paymentId, amount, reason, requestedById);

    let accepted: PaystackRefund;
    try {
      const reply = await this.callPaystack(PAYSTACK_REFUNDS, {
        method: 'POST',
        data: { transaction: reference, amount: amount * KOBO_PER_NAIRA, merchant_note: reason },
      });
      accepted = replySchema.parse(reply).data;
    } catch (error) {
      if (isRefusal(error)) {
        await this.prisma.refund.update({ where: { id: refund.id }, data: { status: RefundStatus.FAILED } });
        this.logger.error(`Paystack refused refund ${refund.id}`, error);
        throw new BadGatewayException('Paystack refused this refund, so no money was sent back');
      }
      // Stays open: trying again blindly could send the money twice
      this.logger.error(`It is not clear whether Paystack received refund ${refund.id}`, error);
      return { status: RefundStatus.PENDING, isReceived: false };
    }
    return this.recordProgress(refund.id, accepted);
  }

  async checkRefund(id: string) {
    this.requireKey();
    const refund = await this.prisma.refund.findUnique({
      where: { id },
      include: { payment: { select: { gatewayMetadata: true, refunds: { select: { externalId: true } } } } },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== RefundStatus.PENDING) return { status: refund.status, isReceived: true };

    try {
      if (refund.externalId) {
        const reply = await this.callPaystack(`${PAYSTACK_REFUNDS}/${encodeURIComponent(refund.externalId)}`, { method: 'GET' });
        return await this.recordProgress(id, replySchema.parse(reply).data);
      }

      const transaction = transactionSchema.safeParse(refund.payment.gatewayMetadata);
      if (!transaction.success) return { status: RefundStatus.PENDING, isReceived: false };
      const from = new Date(refund.createdAt.getTime() - 24 * ARRIVAL_MS).toISOString();
      const { data: listed } = listSchema.parse(
        await this.callPaystack(PAYSTACK_REFUNDS, { method: 'GET', params: { perPage: LIST_SIZE, from } }),
      );
      const known = refund.payment.refunds.map(({ externalId }) => externalId);
      const unknown = listed.filter((entry) => entry.transaction === transaction.data.transactionId && !known.includes(entry.id));
      const match = unknown.find((entry) => entry.amount === refund.amount * KOBO_PER_NAIRA);
      if (match) return await this.recordProgress(id, match);

      const neverArrived =
        unknown.length === 0 && listed.length < LIST_SIZE && Date.now() - refund.createdAt.getTime() > ARRIVAL_MS;
      if (!neverArrived) return { status: RefundStatus.PENDING, isReceived: false };
      await this.prisma.refund.updateMany({
        where: { id, status: RefundStatus.PENDING, externalId: null },
        data: { status: RefundStatus.FAILED },
      });
      return { status: RefundStatus.FAILED, isReceived: false };
    } catch (error) {
      this.logger.error(`Refund ${id} could not be checked`, error);
      throw new BadGatewayException('Paystack could not be reached. Please try again.');
    }
  }

  isAboutRefund(message: unknown) {
    return refundEventSchema.safeParse(message).success;
  }

  // The message only says that something changed. What changed is asked from Paystack itself.
  async handlePaystackMessage(message: unknown) {
    const reference = referenceSchema.safeParse(message);
    const payment = reference.success
      ? await this.prisma.payment.findUnique({
          where: { externalReference: reference.data },
          select: { refunds: { select: { id: true, status: true } } },
        })
      : null;
    if (!payment || payment.refunds.length === 0) {
      this.logger.error('Paystack sent a message about a refund that was not made in Amana. Finance must check it.');
      return { status: 'ignored' };
    }
    const open = payment.refunds.find(({ status }) => status === RefundStatus.PENDING);
    if (!open) return { status: 'already_processed' };
    await this.checkRefund(open.id);
    return { status: 'success' };
  }

  private requireKey() {
    if (!process.env.PAYSTACK_SECRET_KEY) throw new ServiceUnavailableException('Payments are not available yet');
  }

  private callPaystack(url: string, options: { method: string; data?: unknown; params?: Record<string, unknown> }): Promise<unknown> {
    return this.integrations.makeExternalApiCall(url, options, process.env.PAYSTACK_SECRET_KEY);
  }

  private async saveRequest(paymentId: string, amount: number, reason: string, requestedById: string) {
    const found = await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { orderId: true } });
    if (!found) throw new NotFoundException('Payment not found');

    return this.prisma.$transaction(async (tx) => {
      // Two refunds, or a refund and a payout, must not both count the same money
      await lockOrder(tx, found.orderId);
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: {
          refunds: { select: { amount: true, status: true } },
          order: {
            select: {
              payout: { select: { id: true } },
              disputes: { where: { status: { in: [...OPEN_DISPUTE_STATUSES] } }, select: { id: true } },
            },
          },
        },
      });
      if (payment.order.payout || payment.status === PaymentStatus.SETTLED) {
        throw new BadRequestException('The vendor has been paid for this order, so it cannot be refunded here');
      }
      if (payment.order.disputes.length > 0) {
        throw new BadRequestException('Settle the dispute on this order first. Its outcome says how much to refund.');
      }
      if (!HELD_STATUSES.includes(payment.status)) throw new BadRequestException('There is no money to refund on this payment');
      if (payment.gateway !== 'PAYSTACK' || !payment.externalReference) {
        throw new BadRequestException('This payment was not made through Paystack, so it cannot be refunded here');
      }
      if (payment.refunds.some(({ status }) => status === RefundStatus.PENDING)) {
        throw new BadRequestException('Another refund of this payment is not finished yet');
      }
      const refundable = refundableAmount(payment);
      if (amount > refundable) {
        throw new BadRequestException(`No more than ${refundable} ${payment.currency} of this payment can be refunded`);
      }

      const refund = await tx.refund.create({ data: { paymentId, amount, reason, requestedById } });
      await tx.auditLog.create({
        data: {
          actorId: requestedById,
          action: 'REFUND_INITIATED',
          resource: 'PAYMENT',
          resourceId: paymentId,
          metadata: { refundId: refund.id, amount, reason },
        },
      });
      return { refund, reference: payment.externalReference };
    });
  }

  private async recordProgress(id: string, { id: externalId, status: paystackStatus }: PaystackRefund) {
    const status = toStatus(paystackStatus);
    const { requestedById, payment } = await this.prisma.refund.findUniqueOrThrow({
      where: { id },
      select: { requestedById: true, payment: { select: { id: true, orderId: true } } },
    });

    await this.prisma.$transaction(async (tx) => {
      await lockOrder(tx, payment.orderId);
      // Conditional, because Paystack's message and its reply can arrive together
      const saved = await tx.refund.updateMany({ where: { id, status: RefundStatus.PENDING }, data: { externalId, status } });
      if (saved.count === 0) return;
      if (status === RefundStatus.FAILED) {
        this.logger.error(`Refund ${id} failed at Paystack. Finance must try again.`);
        return;
      }
      if (status === RefundStatus.PROCESSED) await this.notifications.tellAboutOrder(tx, payment.orderId, { buyer: 'REFUND_SENT' });

      const payments = await tx.payment.findMany({
        where: { orderId: payment.orderId, status: { in: HELD_STATUSES } },
        select: { id: true, amount: true, refunds: { select: { amount: true, status: true } } },
      });
      if (payments.every((held) => refundableAmount(held) === 0)) {
        // Work must stop as soon as Paystack accepts the refund. A delivered order waits until the buyer has the money.
        await this.endOrder(tx, payment.orderId, requestedById, id, BEFORE_DELIVERY, OrderStatus.CANCELLED);
        if (payments.every((held) => keptAmount(held) === 0)) {
          await this.endOrder(tx, payment.orderId, requestedById, id, [OrderStatus.DELIVERED], OrderStatus.REFUNDED);
        }
      }
      if (payments.some((held) => held.id === payment.id && keptAmount(held) === 0)) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.REFUNDED } });
      }
    });
    return { status, isReceived: true };
  }

  private async endOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
    actorId: string,
    refundId: string,
    from: OrderStatus[],
    newStatus: 'CANCELLED' | 'REFUNDED',
  ) {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true, requestId: true } });
    const ended = await tx.order.updateMany({ where: { id: orderId, status: { in: from } }, data: { status: newStatus } });
    if (ended.count === 0) return;
    await tx.request.update({ where: { id: order.requestId }, data: { status: REQUEST_STATUS_FOR_ORDER[newStatus] } });
    await tx.orderEvent.create({
      data: {
        orderId,
        actorId,
        event: `ORDER_STATUS_CHANGED_TO_${newStatus}`,
        metadata: { previousStatus: order.status, newStatus, refundId },
      },
    });
    if (newStatus === OrderStatus.CANCELLED) {
      await this.notifications.tellAboutOrder(tx, orderId, { buyer: 'ORDER_CANCELLED', vendor: 'ORDER_STOPPED' });
    }
  }
}
