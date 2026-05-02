import { Injectable, UnauthorizedException, Logger, BadRequestException, OnModuleInit } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../db/prisma.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class IntegrationsService implements OnModuleInit {
  private readonly logger = new Logger(IntegrationsService.name);
  private readonly paystackSecret: string;

  constructor(
    private prisma: PrismaService,
    private httpService: HttpService
  ) {
    // Note: Can be adapted to use @nestjs/config if heavily relied on,
    // but standard process.env is used here to avoid adding dependencies.
    this.paystackSecret = process.env.PAYSTACK_WEBHOOK_SECRET || '';
  }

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
      paymentGateways: ['paystack', 'flutterwave'],
      messaging: ['whatsapp', 'sms'],
    };
  }

  /**
   * Validates webhook signature.
   */
  validateWebhookSignature(payload: string, signature: string, secret: string): boolean {
    if (!secret) {
      this.logger.error('Webhook secret configuration missing for signature verification');
      return false;
    }

    const hash = crypto
      .createHmac('sha512', secret)
      .update(payload)
      .digest('hex');

    if (hash !== signature) {
      this.logger.warn('Failed webhook signature verification');
      return false;
    }

    return true;
  }

  /**
   * Processes incoming webhooks with Idempotency Check (E20).
   */
  async processIncomingWebhook(provider: string, payload: Record<string, unknown>) {
    if (provider === 'paystack') {
      const eventType = payload.event as string;
      const data = payload.data as Record<string, unknown>;
      const reference = data?.reference as string;

      if (!reference) {
        throw new BadRequestException('Malformed Paystack event: Missing reference ID');
      }

      // E20: Idempotency Check - ensure we haven't processed this payment event yet
      const existingPayment = await this.prisma.payment.findFirst({
        where: { idempotencyKey: reference } // Uses the idempotency_key defined in architecture
      });

      if (existingPayment && existingPayment.status !== 'PENDING') {
        this.logger.log(`Idempotency caught duplicate event for reference: ${reference}`);
        return { status: 'ignored', reason: 'already_processed' };
      }
      
      this.logger.log(`Processing verified webhook event: ${eventType} for reference: ${reference}`);
      
      // Future delegated logic to PaymentsService...
      return { status: 'success' };
    }

    throw new BadRequestException(`Unsupported webhook provider: ${provider}`);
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