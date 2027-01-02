import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { UNPAID_ORDER_STATUSES } from '@amana/core';
import * as crypto from 'crypto';
import { PrismaService } from '../../db/prisma.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { z } from 'zod';

import { PaymentMethod, type StartPaymentDto } from './dto/start-payment.dto';

const KOBO_PER_NAIRA = 100;
const RECEIVED_STATUSES = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID, PaymentStatus.IN_ESCROW, PaymentStatus.SETTLED];

const PAYSTACK_CHANNELS: Record<PaymentMethod, string[]> = {
  [PaymentMethod.ALL]: ['card', 'bank', 'ussd', 'qr', 'mobile_money', 'bank_transfer'],
  [PaymentMethod.CARD]: ['card'],
  [PaymentMethod.MOBILE_MONEY]: ['mobile_money'],
  [PaymentMethod.BANK_TRANSFER]: ['bank', 'bank_transfer'],
};

const startReplySchema = z.object({ data: z.object({ authorization_url: z.string().url() }) });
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
    private httpService: HttpService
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
        payments: { where: { status: { in: RECEIVED_STATUSES } }, select: { id: true }, take: 1 },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.payments.length > 0) throw new BadRequestException('This order has already been paid');
    if (!UNPAID_ORDER_STATUSES.some((status) => status === order.status)) {
      throw new BadRequestException('This order is not waiting for payment');
    }
    if (!process.env.PAYSTACK_SECRET_KEY) throw new ServiceUnavailableException('Payments are not available yet');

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
            },
          },
          process.env.PAYSTACK_SECRET_KEY,
        ),
      );
      return { authorizationUrl: reply.data.authorization_url, reference };
    } catch (error) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED } });
      this.logger.error(`Payment ${reference} could not be started`, error);
      throw new BadGatewayException('The payment could not be started. Please try again.');
    }
  }

  // Records the money. Moving the order on belongs to the buyer payment work (AM-020).
  async confirmPaystackPayment(message: unknown) {
    const { event } = eventSchema.parse(message);
    if (event !== 'charge.success') return { status: 'ignored' };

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

    // Conditional, so that two copies of a message arriving together are counted once. A start that looked
    // failed to us can still have reached Paystack.
    const { count } = await this.prisma.payment.updateMany({
      where: { id: payment.id, status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] } },
      data: {
        status: PaymentStatus.PAID,
        gatewayMetadata: { transactionId: String(data.id), channel: data.channel, paidAt: data.paid_at },
      },
    });
    return { status: count === 0 ? 'already_processed' : 'success' };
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
      throw new BadRequestException(`External API call failed: ${msg}`);
    }
  }

  /**
   * Initiates a full or partial refund via the external payment provider.
   * Satisfies F4 (Refunds) and E31 (Audit logs for refunds).
   */
  async processRefund(
    actorId: string,
    provider: 'paystack' | 'flutterwave',
    transactionId: string,
    amount?: number,
    reason?: string
  ) {
    let result;

    if (provider === 'paystack') {
      result = await this.makeExternalApiCall(
        'https://api.paystack.co/refund',
        {
          method: 'POST',
          data: {
            transaction: transactionId,
            amount: amount ? amount * 100 : undefined, // Paystack uses kobo
            merchant_note: reason,
          },
        },
        process.env.PAYSTACK_SECRET_KEY
      );
    } else if (provider === 'flutterwave') {
      result = await this.makeExternalApiCall(
        `https://api.flutterwave.com/v3/transactions/${transactionId}/refund`,
        {
          method: 'POST',
          data: { amount, comments: reason },
        },
        process.env.FLUTTERWAVE_SECRET_KEY
      );
    } else {
      throw new BadRequestException(`Unsupported payment provider for refunds: ${provider}`);
    }

    // E31: Strict Audit tracking of financial refunds
    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'REFUND_INITIATED',
        resource: 'PAYMENT_TRANSACTION',
        resourceId: transactionId,
        metadata: { provider, amount, reason },
      },
    });

    return result;
  }
}