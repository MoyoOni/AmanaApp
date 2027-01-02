import {
  Controller,
  Get,
  Post,
  Body,
  Headers,
  Req,
  HttpCode,
  InternalServerErrorException,
  UnauthorizedException,
  type RawBodyRequest,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { IntegrationsService } from './integrations.service';
import { RefundsService } from './refunds.service';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { StartPaymentDto } from './dto/start-payment.dto';

@Controller('integration')
export class ExternalApisController {
  constructor(
    private readonly integrationsService: IntegrationsService,
    private readonly refundsService: RefundsService,
  ) {}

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
    const message: unknown = request.body;
    return this.refundsService.isAboutRefund(message)
      ? this.refundsService.handlePaystackMessage(message)
      : this.integrationsService.confirmPaystackPayment(message);
  }

  @Post('initiate-payment')
  @Roles(UserRole.BUYER)
  initiatePayment(@CurrentUser() user: AuthUser, @Body() dto: StartPaymentDto) {
    return this.integrationsService.startPayment(user.id, dto);
  }
}
