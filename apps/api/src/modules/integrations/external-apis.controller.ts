import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Headers,
  Req,
  Res,
  HttpCode,
  BadRequestException,
  InternalServerErrorException,
  Param,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { IntegrationsService } from './integrations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

interface ApiCallDto {
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  data?: Record<string, unknown>;
  params?: Record<string, unknown>;
}

interface PaymentInitiateDto {
  provider: 'paystack' | 'flutterwave';
  amount: number;
  currency: string;
  email: string;
  orderId: string;
  paymentMethod?: 'all' | 'card' | 'mobile_money' | 'bank_transfer';
}

interface RefundInitiateDto {
  provider: 'paystack' | 'flutterwave';
  transactionId: string;
  amount?: number;
  reason?: string;
}

@Controller('integration')
export class ExternalApisController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get('supported')
  async getSupportedIntegrations() {
    try {
      return await this.integrationsService.getSupportedIntegrations();
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve supported integrations');
    }
  }

  @Post('webhook/:provider')
  @HttpCode(200)
  async handleWebhook(
    @Param('provider') provider: string,
    @Body() payload: Record<string, unknown>,
    @Headers() headers: Record<string, string>,
    @Res() res: Response,
  ) {
    try {
      // Validate webhook signature if available
      const signature = headers['x-paystack-signature'] || 
                        headers['verif-hash'] || 
                        headers['x-webhook-signature'];
      
      if (signature) {
        const secret = provider === 'paystack' 
          ? process.env.PAYSTACK_WEBHOOK_SECRET 
          : process.env.WEBHOOK_SECRET;
          
        const isValid = await this.integrationsService.validateWebhookSignature(
          JSON.stringify(payload),
          signature,
          secret || ''
        );
        
        if (!isValid) {
          return res.status(401).send({ status: 'unauthorized' });
        }
      }

      // Process the webhook
      const result = await this.integrationsService.processIncomingWebhook(provider, payload);
      
      // Return success response
      res.send(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Error processing ${provider} webhook:`, msg);
      res.status(200).send({ status: 'error', message: msg });
    }
  }

  @Post('api-call')
  async makeExternalApiCall(
    @Body() body: ApiCallDto,
    @Headers('x-api-key') apiKey?: string,
  ) {
    try {
      const { endpoint, method, headers, data, params } = body;
      
      if (!endpoint) {
        throw new BadRequestException('Endpoint is required');
      }
      
      if (!method) {
        throw new BadRequestException('Method is required');
      }

      const options = {
        method,
        headers,
        data,
        params,
      };

      return await this.integrationsService.makeExternalApiCall(endpoint, options, apiKey);
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      const msg = error instanceof Error ? error.message : 'Unknown error';
      throw new InternalServerErrorException(`Failed to make external API call: ${msg}`);
    }
  }

  @Post('initiate-payment')
  async initiatePayment(
    @Body() body: PaymentInitiateDto,
  ) {
    try {
      const { provider, amount, currency, email, orderId, paymentMethod = 'all' } = body;
      
      // Prepare data for the payment provider
      let paymentData;
      
      switch (provider) {
        case 'paystack':
          paymentData = await this.initiatePaystackPayment(amount, currency, email, orderId, paymentMethod);
          break;
        case 'flutterwave':
          paymentData = await this.initiateFlutterwavePayment(amount, currency, email, orderId, paymentMethod);
          break;
        default:
          throw new BadRequestException(`Unsupported payment provider: ${provider}`);
      }
      
      return paymentData;
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      const msg = error instanceof Error ? error.message : 'Unknown error';
      throw new InternalServerErrorException(`Failed to initiate payment: ${msg}`);
    }
  }

  private async initiatePaystackPayment(
    amount: number,
    currency: string,
    email: string,
    orderId: string,
    paymentMethod: string,
  ) {
    const channels = paymentMethod === 'all'
      ? ['card', 'bank', 'ussd', 'qr', 'mobile_money', 'bank_transfer']
      : paymentMethod === 'mobile_money'
        ? ['mobile_money']
        : paymentMethod === 'bank_transfer'
          ? ['bank', 'bank_transfer']
          : ['card'];

    // Prepare data for Paystack
    const paystackData = {
      amount: amount * 100, // Paystack expects amount in kobo
      email,
      currency,
      channels,
      reference: `amana-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      metadata: {
        orderId,
      },
    };

    // Make API call to Paystack
    const result = await this.integrationsService.makeExternalApiCall(
      'https://api.paystack.co/transaction/initialize',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        data: paystackData,
      },
    );

    return result;
  }

  private async initiateFlutterwavePayment(
    amount: number,
    currency: string,
    email: string,
    orderId: string,
    paymentMethod: string,
  ) {
    const payment_options = paymentMethod === 'all'
      ? 'card, mobilemoneyghana, mobilemoneyuganda, mobilemoneyrwanda, mobilemoneyzambia, banktransfer'
      : paymentMethod === 'mobile_money'
        ? 'mobilemoneyghana, mobilemoneyuganda, mobilemoneyrwanda, mobilemoneyzambia, mpesa'
        : paymentMethod === 'bank_transfer'
          ? 'banktransfer'
          : 'card';

    // Prepare data for Flutterwave
    const flutterwaveData = {
      amount,
      currency,
      email,
      payment_options,
      tx_ref: `amana-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      redirect_url: `${process.env.FRONTEND_URL}/payment/callback`,
      meta: {
        orderId,
      },
    };

    // Make API call to Flutterwave
    const result = await this.integrationsService.makeExternalApiCall(
      'https://api.flutterwave.com/v3/payments',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        data: flutterwaveData,
      },
    );

    return result;
  }

  @Post('refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE) // Extremely critical missing link - restricting refunds!
  async initiateRefund(
    @CurrentUser() user: AuthUser,
    @Body() body: RefundInitiateDto,
  ) {
    try {
      const { provider, transactionId, amount, reason } = body;
      return await this.integrationsService.processRefund(user.id, provider, transactionId, amount, reason);
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      const msg = error instanceof Error ? error.message : 'Unknown error';
      throw new InternalServerErrorException(`Failed to process refund: ${msg}`);
    }
  }
}