import { Test, TestingModule } from '@nestjs/testing';
import { FinanceService } from './finance.service';
import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProcurementCategory, OrderStatus, Order, Prisma, Refund } from '@prisma/client';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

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
            refund: { findMany: jest.fn() },
          },
        },
        { provide: NotificationsService, useValue: { tellAboutOrder: jest.fn() } },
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

    it('should split odd amounts into whole naira without losing any', () => {
      const { amanaFee, netVendorPayout } = service.calculateOrderFees(1999999);
      expect([amanaFee, netVendorPayout]).toEqual([100000, 1899999]);
    });
  });

  it('should total escrow payments by status and currency, with partial refunds moved to Refunded', async () => {
    const groupBy = prisma.payment.groupBy as unknown as jest.Mock;
    groupBy.mockResolvedValue([{ status: 'PAID', currency: 'NGN', _sum: { amount: 5000 }, _count: 2 }]);

    jest.spyOn(prisma.refund, 'findMany').mockResolvedValue([
      { amount: 1000, payment: { status: 'PAID', currency: 'NGN' } },
      { amount: 500, payment: { status: 'PAID', currency: 'NGN' } },
    ] as unknown as Refund[]);

    await expect(service.getEscrowTotals()).resolves.toEqual([
      { status: 'PAID', currency: 'NGN', amount: 3500, count: 2 },
      { status: 'REFUNDED', currency: 'NGN', amount: 1500, count: 0 },
    ]);
    expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { type: 'ESCROW' } }));
  });

  describe('paying the vendor', () => {
    const delivered = { event: 'ORDER_STATUS_CHANGED_TO_DELIVERED', actorId: 'admin-1' };
    const vendor = { id: 'ven-1', legalName: 'Test Vendor', bankName: 'GTB', bankAccountNo: '1234567890', bankAccountName: 'Test Vendor', bankChanges: [{ confirmedAt: new Date() }] };
    const order = {
      id: 'ord-1',
      number: 1001,
      requestId: 'req-1',
      status: OrderStatus.DELIVERED,
      totalAmount: 500000,
      currency: 'NGN',
      quote: { vendor },
      disputes: [],
      events: [delivered],
      payments: [{ id: 'pay-1', amount: 500000, refunds: [] as object[] }],
    };
    const tx = {
      $queryRaw: jest.fn(),
      order: { findUnique: jest.fn(), updateMany: jest.fn() },
      payout: { create: jest.fn() },
      payment: { updateMany: jest.fn() },
      request: { update: jest.fn() },
      orderEvent: { create: jest.fn() },
    };
    const release = (releasedBy = 'finance-1') => service.releasePayout('ord-1', 'GTB-REF-1', releasedBy);

    beforeEach(() => {
      jest.resetAllMocks();
      tx.order.findUnique.mockResolvedValue(order);
      tx.order.updateMany.mockResolvedValue({ count: 1 });
      tx.payout.create.mockResolvedValue({ id: 'out-1' });
      Object.assign(prisma, { $transaction: (run: (client: typeof tx) => unknown) => run(tx) });
    });

    it('should record one payment of the total minus 5%, settle the escrow and close the order', async () => {
      await expect(release()).resolves.toEqual({ id: 'out-1' });

      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'ord-1', status: 'DELIVERED', disputes: { none: { status: { in: ['OPEN', 'UNDER_INVESTIGATION'] } } } },
        data: { status: 'CLOSED' },
      });
      expect(tx.payout.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord-1', amount: 475000, fee: 25000, reference: 'GTB-REF-1', bankAccountNo: '1234567890', releasedById: 'finance-1',
        }),
      });
      expect(tx.payment.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['pay-1'] } }, data: { status: 'SETTLED' } });
      expect(tx.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'CLOSED' } });
      expect(tx.orderEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'finance-1', event: 'ORDER_STATUS_CHANGED_TO_CLOSED' }),
      });
    });

    it.each([
      ['a partial refund', [{ amount: 100000, status: 'PROCESSED' }], 380000, 20000],
      ['a refund that failed', [{ amount: 100000, status: 'FAILED' }], 475000, 25000],
    ])('should pay what is left minus 5%% after %s', async (_name, refunds, amount, fee) => {
      tx.order.findUnique.mockResolvedValue({ ...order, payments: [{ id: 'pay-1', amount: 500000, refunds }] });
      await release();
      expect(tx.payout.create).toHaveBeenCalledWith({ data: expect.objectContaining({ amount, fee }) });
    });

    it.each([
      ['in favour of the vendor', null, [], 475000],
      ['with a refund that the buyer has received', 100000, [{ amount: 100000, status: 'PROCESSED' }], 380000],
    ])('should pay what is left after a dispute was settled %s', async (_case, refundTotal, refunds, amount) => {
      tx.order.findUnique.mockResolvedValue({
        ...order, disputes: [{ status: 'RESOLVED', refundTotal }], payments: [{ id: 'pay-1', amount: 500000, refunds }],
      });
      await release();
      expect(tx.payout.create).toHaveBeenCalledWith({ data: expect.objectContaining({ amount }) });
    });

    it('should not let the person who approved the delivery release the money', async () => {
      await expect(release('admin-1')).rejects.toThrow(ForbiddenException);
      expect(tx.payout.create).not.toHaveBeenCalled();
    });

    it.each([
      ...Object.values(OrderStatus)
        .filter((status) => status !== OrderStatus.DELIVERED)
        .map((status): [string, object, string] => [`is ${status}`, { status }, 'delivery is approved']),
      ['has a new dispute', { disputes: [{ status: 'OPEN', refundTotal: null }] }, 'not settled yet'],
      ['has a dispute under investigation', { disputes: [{ status: 'UNDER_INVESTIGATION', refundTotal: null }] }, 'not settled yet'],
      ['still owes the buyer an agreed refund', { disputes: [{ status: 'RESOLVED', refundTotal: 100000 }] }, 'refund agreed in the dispute'],
      [
        'has made only part of the agreed refund',
        {
          disputes: [{ status: 'RESOLVED', refundTotal: 100000 }],
          payments: [{ id: 'pay-1', amount: 500000, refunds: [{ amount: 99999, status: 'PROCESSED' }] }],
        },
        'refund agreed in the dispute',
      ],
      ['has no record of the approval', { events: [] }, 'no record of who approved'],
      ['is not paid', { payments: [] }, 'does not match'],
      ['is partly paid', { payments: [{ id: 'pay-1', amount: 499999, refunds: [] }] }, 'does not match'],
      ['was paid twice', { payments: [...order.payments, { id: 'pay-2', amount: 500000, refunds: [] }] }, 'does not match'],
      ['has a refund in progress', { payments: [{ id: 'pay-1', amount: 500000, refunds: [{ amount: 1, status: 'PENDING' }] }] }, 'refund on this order is not finished'],
      ['has new bank details', { quote: { vendor: { ...vendor, bankChanges: [{ confirmedAt: null }] } } }, 'not confirmed the vendor’s bank details'],
      ['has bank details nobody recorded', { quote: { vendor: { ...vendor, bankChanges: [] } } }, 'not confirmed the vendor’s bank details'],
      ['has no vendor', { quote: { vendor: null } }, 'no complete bank details'],
      ...['bankName', 'bankAccountNo', 'bankAccountName'].map((field): [string, object, string] => [
        `has a vendor without ${field}`, { quote: { vendor: { ...vendor, [field]: null } } }, 'no complete bank details',
      ]),
    ])('should refuse an order that %s', async (_case, change, reason) => {
      tx.order.findUnique.mockResolvedValue({ ...order, ...change });
      await expect(release()).rejects.toThrow(reason);
      expect(tx.order.updateMany).not.toHaveBeenCalled();
      expect(tx.payout.create).not.toHaveBeenCalled();
    });

    it('should refuse an unknown order', async () => {
      tx.order.findUnique.mockResolvedValue(null);
      await expect(release()).rejects.toThrow(NotFoundException);
    });

    it('should refuse when someone else released it, or a dispute arrived, at the same moment', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });
      await expect(release()).rejects.toThrow('delivery is approved');
      expect(tx.payout.create).not.toHaveBeenCalled();
    });

    it('should refuse a transfer reference that is already used', async () => {
      tx.payout.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: '6' }));
      await expect(release()).rejects.toThrow('already paid out, or this transfer reference');
    });

    it('should list what is due, with the reason when it cannot be released yet', async () => {
      jest.spyOn(prisma.order, 'findMany').mockResolvedValue([order, { ...order, disputes: [{ status: 'OPEN', refundTotal: null }] }] as unknown as Order[]);

      const [ready, blocked] = await service.getPayoutsDue();

      expect(ready).toMatchObject({ number: 1001, netVendorPayout: 475000, amanaFee: 25000, approvedById: 'admin-1', problem: null });
      expect(blocked?.problem).toContain('not settled yet');
    });
  });

  it('should show what is left to refund after a dispute, without counting refunds on their way', async () => {
    const payment = { status: 'PAID', amount: 500000, order: { number: 1001, payout: null, disputes: [{ refundTotal: 100000 }] } };
    const findMany = jest.fn().mockResolvedValue([
      { ...payment, refunds: [] },
      { ...payment, refunds: [{ amount: 100000, status: 'PENDING' }] },
      { ...payment, status: 'SETTLED', refunds: [] },
    ]);
    Object.assign(prisma.payment, { findMany });

    const payments = await service.getRecentPayments();

    expect(payments.map(({ refundDue }) => refundDue)).toEqual([100000, 0, 0]);
  });

  describe('generateReconciliationCsv', () => {
    it('should take the vendor name from the quote, and refunds off the fee and payout', async () => {
      jest.spyOn(prisma.order, 'findMany').mockResolvedValue([
        {
          id: 'ord-1',
          createdAt: new Date('2026-05-01T00:00:00Z'),
          status: OrderStatus.CLOSED,
          totalAmount: 100000,
          request: { category: ProcurementCategory.CONSTRUCTION },
          quote: { vendor: { legalName: 'Test Vendor Ltd' } },
          payments: [{ amount: 100000, refunds: [] }],
        },
        {
          id: 'ord-2',
          createdAt: new Date('2026-05-02T00:00:00Z'),
          status: OrderStatus.CLOSED,
          totalAmount: 100000,
          request: { category: ProcurementCategory.CONSTRUCTION },
          quote: { vendor: { legalName: 'Test Vendor Ltd' } },
          payments: [{ amount: 100000, refunds: [{ amount: 40000, status: 'PROCESSED' }] }],
        },
      ] as unknown as Order[]);

      const csv = await service.generateReconciliationCsv(new Date('2026-05-01'), new Date('2026-05-31'));

      expect(csv.split('\n').slice(1, 3)).toEqual([
        'ord-1,2026-05-01T00:00:00.000Z,CONSTRUCTION,"Test Vendor Ltd",100000,5000,95000,CLOSED,0',
        'ord-2,2026-05-02T00:00:00.000Z,CONSTRUCTION,"Test Vendor Ltd",100000,3000,57000,CLOSED,40000',
      ]);
    });
  });
});
