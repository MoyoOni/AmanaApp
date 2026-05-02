import { Test, TestingModule } from '@nestjs/testing';
import { FinanceService } from './finance.service';
import { PrismaService } from '../../db/prisma.service';
import { ProcurementCategory, OrderStatus, Order, Request as PrismaRequest, Vendor } from '@prisma/client';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('FinanceService', () => {
  let service: FinanceService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceService,
        {
          provide: PrismaService,
          useValue: {
            order: {
              findUnique: jest.fn(),
              findMany: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<FinanceService>(FinanceService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('calculateOrderFees', () => {
    it('should correctly calculate construction fees (3%)', () => {
      const result = service.calculateOrderFees(100000, ProcurementCategory.CONSTRUCTION);
      expect(result.grossAmount).toBe(100000);
      expect(result.amanaFee).toBe(3000); // 3%
      expect(result.netVendorPayout).toBe(97000);
    });

    it('should correctly calculate solar power fees (5% + 25k flat site inspection)', () => {
      const result = service.calculateOrderFees(1000000, ProcurementCategory.SOLAR_POWER);
      expect(result.grossAmount).toBe(1000000);
      expect(result.amanaFee).toBe(75000); // 5% of 1M (50k) + 25k flat fee
      expect(result.netVendorPayout).toBe(925000);
    });
  });

  describe('prepareVendorPayout', () => {
    it('should throw BadRequestException if order is not DELIVERED or COMPLETED', async () => {
      jest.spyOn(prisma.order, 'findUnique').mockResolvedValue({
        id: 'ord-1',
        status: OrderStatus.PROCESSING,
      } as unknown as Order);

      await expect(service.prepareVendorPayout('ord-1')).rejects.toThrow(BadRequestException);
    });

    it('should prepare payout data accurately for a DELIVERED order', async () => {
      const mockOrder = {
        id: 'ord-2',
        status: OrderStatus.DELIVERED,
        totalAmount: 500000,
        vendorId: 'ven-1',
        request: { category: ProcurementCategory.AV_SOUND },
        vendor: { bankName: 'GTB', bankAccountNo: '1234567890', bankAccountName: 'Test Vendor' }
      } as unknown as (Order & { request: PrismaRequest, vendor: Vendor });

      jest.spyOn(prisma.order, 'findUnique').mockResolvedValue(mockOrder);

      const result = await service.prepareVendorPayout('ord-2');
      
      expect(result.status).toBe('READY_FOR_SETTLEMENT');
      expect(result.payoutBreakdown.amanaFee).toBe(35000); // 7% margin for AV_SOUND
      expect(result.vendorBankDetails.accountNo).toBe('1234567890');
    });
  });
});