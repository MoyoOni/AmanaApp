import { Test } from '@nestjs/testing';

import { PrismaService } from '../../db/prisma.service';

import { ReportingService } from './reporting.service';

describe('ReportingService', () => {
  const model = () => ({ count: jest.fn(), findMany: jest.fn(), groupBy: jest.fn() });
  const prisma = {
    request: model(), quote: model(), order: model(), payment: model(), vendor: model(), user: model(), dispute: model(),
  };
  const from = new Date('2027-01-01');
  const to = new Date('2027-01-31');
  let service: ReportingService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [ReportingService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(ReportingService);
  });

  it('should rank categories by number of requests', async () => {
    prisma.request.findMany.mockResolvedValue([{ category: 'AV_SOUND' }, { category: 'SOLAR_POWER' }, { category: 'SOLAR_POWER' }]);

    await expect(service.getTopCategoriesReport()).resolves.toEqual([
      { category: 'SOLAR_POWER', count: 2 },
      { category: 'AV_SOUND', count: 1 },
    ]);
  });

  it('should leave out drafts and use the chosen dates', async () => {
    prisma.request.findMany.mockResolvedValue([]);
    await service.getTopCategoriesReport(from, to);

    expect(prisma.request.findMany.mock.calls[0][0].where).toEqual({
      status: { not: 'DRAFT' },
      createdAt: { gte: from, lte: to },
    });
  });

  describe('money reports', () => {
    const payment = (day: string, amount: number, refunds: object[] = []) => ({ createdAt: new Date(`2027-01-${day}T10:00:00Z`), amount, refunds });

    it('should add up what was kept of each payment, by day', async () => {
      prisma.payment.findMany.mockResolvedValue([
        payment('02', 1000),
        payment('02', 500, [{ amount: 200, status: 'PROCESSED' }, { amount: 100, status: 'FAILED' }, { amount: 50, status: 'PENDING' }]),
        payment('03', 700),
      ]);

      await expect(service.getRevenueReport(from, to)).resolves.toMatchObject({
        totalRevenue: 2000, count: 3, dailyRevenue: { '2027-01-02': 1300, '2027-01-03': 700 },
      });
      expect(prisma.payment.findMany.mock.calls[0][0].where).toEqual({
        status: { in: ['PAID', 'SETTLED'] }, createdAt: { gte: from, lte: to },
      });
    });

    it('should look at the last 30 days when no dates are chosen', async () => {
      prisma.payment.findMany.mockResolvedValue([]);
      await expect(service.getRevenueReport()).resolves.toMatchObject({ totalRevenue: 0, count: 0 });
      const { gte } = prisma.payment.findMany.mock.calls[0][0].where.createdAt;
      expect(Math.round((Date.now() - gte.getTime()) / 86_400_000)).toBe(30);
    });

    it('should total the orders in the chosen dates', async () => {
      prisma.order.findMany.mockResolvedValue([{ totalAmount: 1000 }, { totalAmount: 250 }]);
      await expect(service.getOrdersReport(from, to)).resolves.toMatchObject({ totalValue: 1250, count: 2 });
      await service.getOrdersReport();
      expect(prisma.order.findMany.mock.calls.map(([{ where }]) => where)).toEqual([{ createdAt: { gte: from, lte: to } }, {}]);
    });

    it('should count a vendor’s orders, payments and accepted quotes', async () => {
      const order = { payments: [{ amount: 600 }, { amount: 400 }] };
      prisma.vendor.findMany.mockResolvedValue([
        { id: 'ven-1', legalName: 'Eko', quotes: [{ order }, { order: null }, { order: null }] },
        { id: 'ven-2', legalName: 'New', quotes: [] },
      ]);
      await expect(service.getVendorPerformanceReport(from, to)).resolves.toMatchObject([
        { totalOrders: 1, totalRevenue: 1000, totalQuotes: 3, quoteConversionRate: 33.33 },
        { totalOrders: 0, totalRevenue: 0, totalQuotes: 0, quoteConversionRate: 0 },
      ]);
    });
  });

  it('should group disputes by status and type', async () => {
    prisma.dispute.findMany.mockResolvedValue([
      { status: 'OPEN', type: 'OTHER' }, { status: 'OPEN', type: 'WRONG_ITEMS' }, { status: 'RESOLVED', type: 'OTHER' },
    ]);
    await expect(service.getDisputeReport(from, to)).resolves.toMatchObject({
      count: 3, byStatus: { OPEN: 2, RESOLVED: 1 }, byType: { OTHER: 2, WRONG_ITEMS: 1 },
    });
  });

  it('should keep drafts out of the request report and the dashboard', async () => {
    await service.getRequestsReport(from, to);
    expect(prisma.request.findMany.mock.calls[0][0].where).toEqual({ status: { not: 'DRAFT' }, createdAt: { gte: from, lte: to } });

    prisma.request.count.mockResolvedValue(5);
    prisma.request.groupBy.mockResolvedValue([{ status: 'SUBMITTED', _count: 5 }]);
    await expect(service.getDashboardStats()).resolves.toMatchObject({
      total: { requests: 5 }, recent: { requests: 5 }, breakdowns: { requests: [{ status: 'SUBMITTED', _count: 5 }] },
    });
    for (const [{ where }] of prisma.request.count.mock.calls) expect(where).toMatchObject({ status: { not: 'DRAFT' } });
  });
});
