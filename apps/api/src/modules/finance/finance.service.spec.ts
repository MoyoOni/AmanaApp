import { Test, TestingModule } from '@nestjs/testing';
import { FinanceService } from './finance.service';
import { PrismaService } from '../../db/prisma.service';
import { ProcurementCategory, OrderStatus, Order } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';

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
            payment: { groupBy: jest.fn() },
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
    it('should take 5% from the vendor payout, with no fixed charge', () => {
      expect(service.calculateOrderFees(1000000)).toEqual({
        grossAmount: 1000000,
        amanaFee: 50000,
        netVendorPayout: 950000,
        commissionPercentage: '5.0%',
        flatFeeNgn: 0,
      });
    });
  });

  it('should total escrow payments by status and currency', async () => {
    const groupBy = prisma.payment.groupBy as unknown as jest.Mock;
    groupBy.mockResolvedValue([{ status: 'PAID', currency: 'NGN', _sum: { amount: 5000 }, _count: 2 }]);

    await expect(service.getEscrowTotals()).resolves.toEqual([
      { status: 'PAID', currency: 'NGN', amount: 5000, count: 2 },
    ]);
    expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { type: 'ESCROW' } }));
  });

  describe('prepareVendorPayout', () => {
    const mockOrder = (overrides: Record<string, unknown> = {}) =>
      jest.spyOn(prisma.order, 'findUnique').mockResolvedValue({
        id: 'ord-1',
        status: OrderStatus.DELIVERED,
        totalAmount: 500000,
        quote: {
          vendorId: 'ven-1',
          vendor: { bankName: 'GTB', bankAccountNo: '1234567890', bankAccountName: 'Test Vendor' },
        },
        disputes: [],
        events: [],
        ...overrides,
      } as unknown as Order);

    const payable: OrderStatus[] = [OrderStatus.DELIVERED, OrderStatus.CLOSED];

    it.each(Object.values(OrderStatus).filter((status) => !payable.includes(status)))(
      'should reject an order that is %s',
      async (status) => {
        mockOrder({ status });
        await expect(service.prepareVendorPayout('ord-1')).rejects.toThrow('after delivery verification');
      },
    );

    it.each(payable)('should prepare payout data accurately for a %s order', async (status) => {
      mockOrder({ status });

      const result = await service.prepareVendorPayout('ord-1');

      expect(result.status).toBe('READY_FOR_SETTLEMENT');
      expect(result.vendorId).toBe('ven-1');
      expect(result.payoutBreakdown.amanaFee).toBe(25000);
      expect(result.vendorBankDetails.accountNo).toBe('1234567890');
    });

    it.each(payable)('should block a %s order that has a dispute record', async (status) => {
      mockOrder({ status, disputes: [{ id: 'dis-1' }] });
      await expect(service.prepareVendorPayout('ord-1')).rejects.toThrow('has been disputed');
    });

    it('should block an order that was marked DISPUTED without a dispute record', async () => {
      mockOrder({ status: OrderStatus.CLOSED, events: [{ id: 'evt-1' }] });
      await expect(service.prepareVendorPayout('ord-1')).rejects.toThrow('has been disputed');
    });

    it.each(['bankName', 'bankAccountNo', 'bankAccountName'])('should block a vendor without %s', async (field) => {
      const vendor = { bankName: 'GTB', bankAccountNo: '1234567890', bankAccountName: 'Test Vendor', [field]: null };
      mockOrder({ quote: { vendorId: 'ven-1', vendor } });
      await expect(service.prepareVendorPayout('ord-1')).rejects.toThrow('no complete bank details');
    });

    it('should throw NotFoundException if the order does not exist', async () => {
      jest.spyOn(prisma.order, 'findUnique').mockResolvedValue(null);
      await expect(service.prepareVendorPayout('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('generateReconciliationCsv', () => {
    it('should take the vendor name from the quote', async () => {
      jest.spyOn(prisma.order, 'findMany').mockResolvedValue([
        {
          id: 'ord-1',
          createdAt: new Date('2026-05-01T00:00:00Z'),
          status: OrderStatus.CLOSED,
          totalAmount: 100000,
          request: { category: ProcurementCategory.CONSTRUCTION },
          quote: { vendor: { legalName: 'Test Vendor Ltd' } },
        },
      ] as unknown as Order[]);

      const csv = await service.generateReconciliationCsv(new Date('2026-05-01'), new Date('2026-05-31'));

      expect(csv.split('\n')[1]).toBe(
        'ord-1,2026-05-01T00:00:00.000Z,CONSTRUCTION,"Test Vendor Ltd",100000,5000,95000,CLOSED',
      );
    });
  });
});
