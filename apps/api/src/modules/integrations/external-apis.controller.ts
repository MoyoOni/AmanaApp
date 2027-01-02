import {
  Controller,
  Get,
  Post,
  Body,
  Headers,
  Req,
  HttpCode,
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { IntegrationsService } from './integrations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { StartPaymentDto } from './dto/start-payment.dto';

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
    } catch {
      throw new InternalServerErrorException('Failed to retrieve supported integrations');
    }
  }

  // Paystack cannot sign in, so the signature is what proves that a message is real.
  // Failures are not hidden: Paystack sends a message again unless it gets a success reply.
  @Post('webhook/paystack')
  @Public()
  @SkipThrottle()
  @HttpCode(200)
  handlePaystackWebhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-paystack-signature') signature?: string,
  ) {
    if (!request.rawBody || !this.integrationsService.isSignedByPaystack(request.rawBody, signature)) {
      throw new UnauthorizedException('Invalid signature');
    }
    return this.integrationsService.confirmPaystackPayment(request.body);
  }

  @Post('initiate-payment')
  @Roles(UserRole.BUYER)
  initiatePayment(@CurrentUser() user: AuthUser, @Body() dto: StartPaymentDto) {
    return this.integrationsService.startPayment(user.id, dto);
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