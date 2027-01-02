import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';
import { OrderStatus, PaymentStatus, ProcurementCategory } from '@prisma/client';

@Injectable()
export class FinanceService {
  private readonly logger = new Logger(FinanceService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * F3: Fee and commission structure configured per category.
   * Amana takes different margins based on the friction and volume of the category.
   */
  getFeeStructure(category: string | ProcurementCategory) {
    let commissionPercentage = 0.05; // 5% Default Baseline
    let flatFeeNgn = 0;

    switch (category) {
      case 'CONSTRUCTION':
        // High volume, lower margin
        commissionPercentage = 0.03;
        break;
      case 'AV_SOUND':
        // Specialized, higher margin
        commissionPercentage = 0.07;
        break;
      case 'SOLAR_POWER':
        // High ticket, standard margin + fixed site inspection fee
        commissionPercentage = 0.05;
        flatFeeNgn = 25000;
        break;
      case 'OFFICE_FITOUT':
        commissionPercentage = 0.06;
        break;
    }

    return { commissionPercentage, flatFeeNgn };
  }

  /**
   * Calculates the exact split between Amana's revenue and the Vendor's net payout.
   */
  calculateOrderFees(grossAmount: number, category: string | ProcurementCategory) {
    const { commissionPercentage, flatFeeNgn } = this.getFeeStructure(category);
    
    const amanaFee = (grossAmount * commissionPercentage) + flatFeeNgn;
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
   * Prepares the exact settlement data needed to release escrow funds to the vendor.
   */
  async prepareVendorPayout(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        request: true,
        quote: { include: { vendor: { omit: WITH_BANK_DETAILS } } },
        disputes: { select: { id: true }, take: 1 },
        // An order can be marked DISPUTED without a Dispute record
        events: {
          where: { event: `ORDER_STATUS_CHANGED_TO_${OrderStatus.DISPUTED}` },
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    if (order.status !== OrderStatus.DELIVERED && order.status !== OrderStatus.CLOSED) {
      throw new BadRequestException('Escrow funds can only be prepared for payout after delivery verification.');
    }

    if (order.disputes.length > 0 || order.events.length > 0) {
      throw new BadRequestException('This order has been disputed. Finance must review the payout manually.');
    }

    const category = order.request?.category || 'UNKNOWN';
    const breakdown = this.calculateOrderFees(order.totalAmount, category);
    const { vendor, vendorId } = order.quote;

    if (!vendor?.bankName || !vendor.bankAccountNo || !vendor.bankAccountName) {
      throw new BadRequestException('The vendor has no complete bank details. Add them before preparing this payout.');
    }

    return {
      orderId: order.id,
      vendorId,
      vendorBankDetails: {
        bankName: vendor.bankName,
        accountNo: vendor.bankAccountNo,
        accountName: vendor.bankAccountName
      },
      payoutBreakdown: breakdown,
      status: 'READY_FOR_SETTLEMENT'
    };
  }

  async getRecentPayments(status?: PaymentStatus) {
    return this.prisma.payment.findMany({
      where: { status },
      // Gateway metadata can hold the buyer's phone number
      omit: { gatewayMetadata: true, idempotencyKey: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getEscrowTotals() {
    const groups = await this.prisma.payment.groupBy({
      by: ['status', 'currency'],
      where: { type: 'ESCROW' },
      _sum: { amount: true },
      _count: true,
    });
    return groups.map(({ status, currency, _sum, _count }) => ({
      status,
      currency,
      amount: _sum.amount ?? 0,
      count: _count,
    }));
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
      include: { request: true, quote: { include: { vendor: true } } }
    });

    let csv = 'OrderID,Date,Category,Vendor,GrossAmount,AmanaFee,NetPayout,Status\n';
    
    for (const order of orders) {
      const category = order.request?.category || 'UNKNOWN';
      const vendorName = order.quote.vendor?.legalName ? `"${order.quote.vendor.legalName}"` : 'Unknown';
      const breakdown = this.calculateOrderFees(order.totalAmount, category);
      
      csv += `${order.id},${order.createdAt.toISOString()},${category},${vendorName},${breakdown.grossAmount},${breakdown.amanaFee},${breakdown.netVendorPayout},${order.status}\n`;
    }
    
    return csv;
  }
}