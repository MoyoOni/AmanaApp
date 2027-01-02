import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { OrderStatus, PaymentStatus, type Prisma } from '@prisma/client';
import { UNPAID_ORDER_STATUSES } from '@amana/core';
import * as crypto from 'crypto';
import { PrismaService } from '../../db/prisma.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { z } from 'zod';

import { webAppUrl } from '../../common/web-app-url';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentMethod, type StartPaymentDto } from './dto/start-payment.dto';

const KOBO_PER_NAIRA = 100;
// A buyer who comes back within this time continues the same checkout, which can only be paid once
const CHECKOUT_REUSE_MS = 60 * 60 * 1000;
// Paystack's own message normally arrives first
const CONFIRMATION_WAIT_MS = 5 * 60 * 1000;
// A checkout this old was almost certainly never paid
const CONFIRMATION_GIVE_UP_MS = 7 * 24 * 60 * 60 * 1000;
const RECEIVED_STATUSES = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID, PaymentStatus.IN_ESCROW, PaymentStatus.SETTLED];

const PAYSTACK_CHANNELS: Record<PaymentMethod, string[]> = {
  [PaymentMethod.ALL]: ['card', 'bank', 'ussd', 'qr', 'mobile_money', 'bank_transfer'],
  [PaymentMethod.CARD]: ['card'],
  [PaymentMethod.MOBILE_MONEY]: ['mobile_money'],
  [PaymentMethod.BANK_TRANSFER]: ['bank', 'bank_transfer'],
};

const openCheckoutSchema = z.object({ authorizationUrl: z.string().url() });
const startReplySchema = z.object({ data: z.object({ authorization_url: z.string().url() }) });
const checkSchema = z.object({ data: z.object({ status: z.string() }) });
const eventSchema = z.object({ event: z.string() });
const chargeSchema = z.object({
  data: z.object({
    id: z.union([z.number(), z.string()]),
    reference: z.string(),
    amount: z.number(),
    currency: z.string(),
    channel: z.string().nullish(),
    paid_at: z.string().nullish(),
  }),
});

@Injectable()
export class IntegrationsService implements OnModuleInit {
  private readonly logger = new Logger(IntegrationsService.name);

  constructor(
    private prisma: PrismaService,
    private httpService: HttpService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.enforceProductionKeys();
  }

  private enforceProductionKeys() {
    const isProd = process.env.NODE_ENV === 'production';
    const paystackKey = process.env.PAYSTACK_SECRET_KEY || '';
    const flutterwaveKey = process.env.FLUTTERWAVE_SECRET_KEY || '';

    const usingTestKeys = paystackKey.includes('test') || flutterwaveKey.includes('test');

    if (isProd && usingTestKeys) {
      this.logger.error('CRITICAL (E18): Payment gateways are using TEST keys in PRODUCTION environment!');
      // Throwing error ensures the app fails to start if improperly configured for prod
      throw new Error('Launch Readiness E18: Application cannot start in production with test payment keys');
    } else if (!isProd && !usingTestKeys && (paystackKey || flutterwaveKey)) {
      this.logger.warn('WARNING: Using LIVE payment keys in non-production environment!');
    }
  }

  async getSupportedIntegrations() {
    return {
      paymentGateways: ['paystack'],
      messaging: ['whatsapp', 'sms'],
    };
  }

  // Paystack signs the exact bytes it sends with the account's secret key
  isSignedByPaystack(rawBody: Buffer, signature?: string): boolean {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) {
      this.logger.error('A Paystack message was refused, because PAYSTACK_SECRET_KEY is not set');
      return false;
    }
    if (!signature) return false;

    const expected = Buffer.from(crypto.createHmac('sha512', secret).update(rawBody).digest('hex'));
    const received = Buffer.from(signature);
    return received.length === expected.length && crypto.timingSafeEqual(received, expected);
  }

  async startPayment(buyerId: string, { orderId, paymentMethod = PaymentMethod.ALL }: StartPaymentDto) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, buyerId },
      select: {
        status: true,
        totalAmount: true,
        currency: true,
        buyer: { select: { email: true } },
        payments: {
          where: { status: { in: [...RECEIVED_STATUSES, PaymentStatus.PENDING] } },
          select: { status: true, externalReference: true, gatewayMetadata: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.payments.some(({ status }) => status !== PaymentStatus.PENDING)) throw new BadRequestException('This order has already been paid');
    if (!UNPAID_ORDER_STATUSES.some((status) => status === order.status)) {
      throw new BadRequestException('This order is not waiting for payment');
    }
    if (!process.env.PAYSTACK_SECRET_KEY) throw new ServiceUnavailableException('Payments are not available yet');

    const open = order.payments[0];
    const openCheckout = openCheckoutSchema.safeParse(open?.gatewayMetadata);
    if (open && openCheckout.success && Date.now() - open.createdAt.getTime() < CHECKOUT_REUSE_MS) {
      return { authorizationUrl: openCheckout.data.authorizationUrl, reference: open.externalReference };
    }

    // Saved first, so that a confirmation always has a payment to match
    const reference = `amana-${crypto.randomUUID()}`;
    const payment = await this.prisma.payment.create({
      data: {
        orderId,
        externalReference: reference,
        amount: order.totalAmount,
        currency: order.currency,
        gateway: 'PAYSTACK',
      },
    });

    try {
      const reply = startReplySchema.parse(
        await this.makeExternalApiCall(
          'https://api.paystack.co/transaction/initialize',
          {
            method: 'POST',
            data: {
              amount: order.totalAmount * KOBO_PER_NAIRA,
              email: order.buyer.email,
              currency: order.currency,
              channels: PAYSTACK_CHANNELS[paymentMethod],
              reference,
              metadata: { orderId },
              callback_url: `${webAppUrl()}/dashboard/orders/${orderId}/pay`,
            },
          },
          process.env.PAYSTACK_SECRET_KEY,
        ),
      );
      const authorizationUrl = reply.data.authorization_url;
      // Conditional, so that a confirmation that has already arrived is not overwritten
      await this.prisma.payment.updateMany({
        where: { id: payment.id, status: PaymentStatus.PENDING },
        data: { gatewayMetadata: { authorizationUrl } },
      });
      return { authorizationUrl, reference };
    } catch (error) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED } });
      this.logger.error(`Payment ${reference} could not be started`, error);
      throw new BadGatewayException('The payment could not be started. Please try again.');
    }
  }

  // Records the money and moves the order to Paid
  async confirmPaystackPayment(message: unknown) {
    const { event } = eventSchema.parse(message);
    if (event !== 'charge.success') return { status: 'ignored' };
    return this.recordCharge(message);
  }

  @Cron('*/15 * * * *')
  async findLostPayments() {
    const now = Date.now();
    await this.checkPendingPayments({
      createdAt: { gte: new Date(now - CONFIRMATION_GIVE_UP_MS), lte: new Date(now - CONFIRMATION_WAIT_MS) },
    });
  }

  // Asks Paystack itself, in case its message was lost or is still on its way
  async checkPendingPayments(where: Prisma.PaymentWhereInput) {
    if (!process.env.PAYSTACK_SECRET_KEY) return;
    const payments = await this.prisma.payment.findMany({
      where: { ...where, status: PaymentStatus.PENDING, gateway: 'PAYSTACK', externalReference: { not: null } },
      select: { externalReference: true },
      orderBy: { createdAt: 'asc' },
    });

    for (const { externalReference } of payments) {
      try {
        const reply: unknown = await this.makeExternalApiCall(
          `https://api.paystack.co/transaction/verify/${externalReference}`,
          { method: 'GET' },
          process.env.PAYSTACK_SECRET_KEY,
        );
        if (checkSchema.parse(reply).data.status !== 'success') continue;
        const { status } = await this.recordCharge(reply);
        if (status === 'success') this.logger.warn(`Payment ${externalReference} was paid, but Paystack's message had not arrived`);
      } catch (error) {
        // The others must still be checked
        this.logger.error(`Payment ${externalReference} could not be checked`, error);
      }
    }
  }

  private async recordCharge(message: unknown) {
    const { data } = chargeSchema.parse(message);
    const payment = await this.prisma.payment.findUnique({ where: { externalReference: data.reference } });
    if (!payment) {
      this.logger.error(`Paystack confirmed ${data.reference}, which is not one of our payments`);
      return { status: 'ignored' };
    }
    if (data.amount !== payment.amount * KOBO_PER_NAIRA || data.currency !== payment.currency) {
      this.logger.error(`Paystack confirmed ${data.reference} with a different amount or currency. Finance must check it.`);
      return { status: 'ignored' };
    }

    return this.prisma.$transaction(async (tx) => {
      // Conditional, so that two copies of a message arriving together are counted once. A start that looked
      // failed to us can still have reached Paystack.
      const received = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] } },
        data: {
          status: PaymentStatus.PAID,
          gatewayMetadata: { transactionId: String(data.id), channel: data.channel, paidAt: data.paid_at },
        },
      });
      if (received.count === 0) return { status: 'already_processed' };

      const order = await tx.order.updateMany({
        where: { id: payment.orderId, status: { in: [...UNPAID_ORDER_STATUSES] } },
        data: { status: OrderStatus.PAID },
      });
      if (order.count === 0) {
        // The money is real, so it stays recorded: the order was paid twice, or cancelled before the payment arrived
        this.logger.error(`Payment ${data.reference} arrived for an order that was not waiting for it. Finance must check it.`);
        await this.notifications.tellAboutOrder(tx, payment.orderId, { staff: 'UNEXPECTED_PAYMENT' });
        return { status: 'success' };
      }

      await tx.orderEvent.create({
        data: {
          orderId: payment.orderId,
          actorId: 'SYSTEM',
          event: `ORDER_STATUS_CHANGED_TO_${OrderStatus.PAID}`,
          metadata: { newStatus: OrderStatus.PAID, paymentId: payment.id },
        },
      });
      await this.notifications.tellAboutOrder(tx, payment.orderId, { buyer: 'PAYMENT_RECEIVED', vendor: 'ORDER_PAID' });
      return { status: 'success' };
    });
  }

  async makeExternalApiCall(
    endpoint: string, 
    options: { method: string; headers?: Record<string, string>; data?: unknown; params?: Record<string, unknown> }, 
    apiKey?: string
  ) {
    const headers = { ...options.headers };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    try {
      const response = await firstValueFrom(
        this.httpService.request({
          url: endpoint,
          method: options.method,
          headers,
          data: options.data,
          params: options.params,
        })
      );
      return response.data;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      // E37: Explicitly tag as Payment API to trigger critical Sentry routing
      this.logger.error(`External Payment API call failed: ${endpoint} - ${msg}`);
      throw new BadRequestException(`External API call failed: ${msg}`, { cause: error });
    }
  }
}
