import { Body, Controller, Get, Param, Post, Query, UseGuards, Res, BadRequestException, ParseEnumPipe } from '@nestjs/common';
import { Response } from 'express';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { ReleasePayoutDto } from './dto/release-payout.dto';
import { PaymentStatus, UserRole } from '@prisma/client';

@Controller('finance')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE) // Extremely strict access
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('fee-structure/:category')
  getCategoryFeeStructure() {
    return this.financeService.getFeeStructure();
  }

  @Get('payments')
  getRecentPayments(
    @Query('status', new ParseEnumPipe(PaymentStatus, { optional: true })) status?: PaymentStatus,
  ) {
    return this.financeService.getRecentPayments(status);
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