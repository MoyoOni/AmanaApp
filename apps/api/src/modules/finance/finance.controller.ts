import { Body, Controller, Get, Param, Post, Query, UseGuards, Res, BadRequestException } from '@nestjs/common';
import { Response } from 'express';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { RefundsService } from '../integrations/refunds.service';
import { BankDetailsService } from '../vendors/bank-details.service';
import { PaymentFilterDto } from './dto/payment-filter.dto';
import { ReleasePayoutDto } from './dto/release-payout.dto';
import { RequestRefundDto } from './dto/request-refund.dto';
import { UserRole } from '@prisma/client';

@Controller('finance')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE) // Extremely strict access
export class FinanceController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly refundsService: RefundsService,
    private readonly bankDetailsService: BankDetailsService,
  ) {}

  @Get('fee-structure/:category')
  getCategoryFeeStructure() {
    return this.financeService.getFeeStructure();
  }

  @Get('payments')
  getRecentPayments(@Query() { status, order }: PaymentFilterDto) {
    return this.financeService.getRecentPayments(status, order);
  }

  @Get('totals')
  getEscrowTotals() {
    return this.financeService.getEscrowTotals();
  }

  @Get('payouts/due')
  getPayoutsDue() {
    return this.financeService.getPayoutsDue();
  }

  @Post('payouts/:orderId')
  @Roles(UserRole.FINANCE)
  releasePayout(@Param('orderId') orderId: string, @Body() { reference }: ReleasePayoutDto, @CurrentUser() user: AuthUser) {
    return this.financeService.releasePayout(orderId, reference, user.id);
  }

  @Get('bank-changes')
  getBankChanges() {
    return this.bankDetailsService.getUnconfirmed();
  }

  @Post('bank-changes/:id/confirm')
  @Roles(UserRole.FINANCE)
  confirmBankChange(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.bankDetailsService.confirm(id, user.id);
  }

  @Post('refunds')
  @Roles(UserRole.FINANCE)
  requestRefund(@Body() dto: RequestRefundDto, @CurrentUser() user: AuthUser) {
    return this.refundsService.requestRefund(dto, user.id);
  }

  // For a refund whose outcome is not known yet
  @Post('refunds/:id/check')
  @Roles(UserRole.FINANCE)
  checkRefund(@Param('id') id: string) {
    return this.refundsService.checkRefund(id);
  }

  @Get('export/reconciliation')
  async exportReconciliationCsv(
    @Query('startDate') startDateStr: string,
    @Query('endDate') endDateStr: string,
    @Res() res: Response
  ) {
    if (!startDateStr || !endDateStr) {
      throw new BadRequestException('startDate and endDate query parameters are required');
    }

    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid date formats provided');
    }

    const csvData = await this.financeService.generateReconciliationCsv(startDate, endDate);

    // Return as a downloadable file
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="amana_reconciliation_${startDateStr}_to_${endDateStr}.csv"`
    );
    res.send(csvData);
  }
}