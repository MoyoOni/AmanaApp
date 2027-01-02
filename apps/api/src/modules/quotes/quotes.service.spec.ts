import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { PrismaService } from '../../db/prisma.service';

import { QuotesService } from './quotes.service';

describe('QuotesService', () => {
  const tx = {
    quote: { updateMany: jest.fn(), findUnique: jest.fn() },
    quoteLineItem: { deleteMany: jest.fn(), createMany: jest.fn() },
    request: { updateMany: jest.fn() },
  };
  const prisma = {
    $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    vendor: { findUnique: jest.fn() },
    request: { findUnique: jest.fn(), updateMany: jest.fn() },
    quote: { create: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
  };
  const item = { description: 'Cement', quantity: 2, unit: 'bag', unitPrice: 500 };
  const data = { requestId: 'req-1', validUntil: new Date(), lineItems: [item] };
  let service: QuotesService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [QuotesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(QuotesService);
  });

  it("should create quotes under the user's vendor profile", async () => {
    prisma.vendor.findUnique.mockResolvedValue({ id: 'vendor-1' });
    prisma.request.findUnique.mockResolvedValue({ id: 'req-1' });

    await service.createForVendor('user-1', data);

    expect(prisma.quote.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ vendorId: 'vendor-1' }) }),
    );
  });

  it('should refuse a user with no vendor profile', async () => {
    prisma.vendor.findUnique.mockResolvedValue(null);

    await expect(service.createForVendor('user-1', data)).rejects.toThrow(ForbiddenException);
    expect(prisma.quote.create).not.toHaveBeenCalled();
  });

  it('should list quotes through the linked user', async () => {
    await service.findByVendor('user-1');

    expect(prisma.quote.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { vendor: { userId: 'user-1' } } }),
    );
  });

  it('should expire sent quotes only after their last day', async () => {
    jest.useFakeTimers({ now: new Date('2027-03-10T15:00:00Z') });
    prisma.quote.updateMany.mockResolvedValue({ count: 1 });

    await service.expireOverdueQuotes();
    jest.useRealTimers();

    expect(prisma.quote.updateMany).toHaveBeenCalledWith({
      where: { status: 'SENT', validUntil: { lt: new Date('2027-03-10T00:00:00Z') } },
      data: { status: 'EXPIRED' },
    });
  });

  describe('amounts', () => {
    beforeEach(() => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'vendor-1' });
      prisma.request.findUnique.mockResolvedValue({ id: 'req-1' });
    });

    it('should work out the total from the items and ignore one from the client', async () => {
      const fromClient = { ...data, totalAmount: 5, lineItems: [item, { ...item, quantity: 1.5, unitPrice: 333 }] };

      await service.createForVendor('user-1', fromClient);

      const created = prisma.quote.create.mock.calls[0][0].data;
      expect(created.totalAmount).toBe(1500);
      expect(created.lineItems.create.map((line: { totalPrice: number }) => line.totalPrice)).toEqual([1000, 500]);
    });

    it.each([
      ['no items', []],
      ['a zero total', [{ ...item, unitPrice: 0 }]],
      ['a negative price', [item, { ...item, unitPrice: -1 }]],
      ['a part-naira price', [{ ...item, unitPrice: 1.5 }]],
      ['a zero quantity', [{ ...item, quantity: 0 }]],
      ['a quantity that is not a number', [{ ...item, quantity: NaN }]],
      ['a total the database cannot hold', [{ ...item, unitPrice: 2_000_000_000 }]],
    ])('should refuse %s', async (_label, lineItems) => {
      prisma.quote.findFirst.mockResolvedValue({ id: 'q-1' });

      await expect(service.createForVendor('user-1', { ...data, lineItems })).rejects.toThrow(BadRequestException);
      await expect(service.update('q-1', 'user-1', { lineItems })).rejects.toThrow(BadRequestException);
      expect(prisma.quote.create).not.toHaveBeenCalled();
      expect(tx.quote.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('drafts', () => {
    const markQuoted = { where: { id: 'req-1', status: 'SOURCING' }, data: { status: 'QUOTED' } };

    beforeEach(() => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'vendor-1' });
      prisma.request.findUnique.mockResolvedValue({ id: 'req-1' });
    });

    it('should send a new quote and mark the request as quoted', async () => {
      await service.createForVendor('user-1', data);

      expect(prisma.quote.create.mock.calls[0][0].data.status).toBe('SENT');
      expect(prisma.request.updateMany).toHaveBeenCalledWith(markQuoted);
    });

    it('should leave the request alone until a draft is sent', async () => {
      await service.createForVendor('user-1', { ...data, isDraft: true });

      expect(prisma.quote.create.mock.calls[0][0].data.status).toBe('DRAFT');
      expect(prisma.request.updateMany).not.toHaveBeenCalled();

      prisma.quote.findFirst.mockResolvedValue({ id: 'q-1', requestId: 'req-1' });
      tx.quote.updateMany.mockResolvedValue({ count: 1 });
      await service.send('q-1', 'user-1');

      expect(tx.request.updateMany).toHaveBeenCalledWith(markQuoted);
    });
  });

  describe('changes', () => {
    const open = { id: 'q-1', status: { in: ['DRAFT', 'SENT'] } };

    beforeEach(() => prisma.quote.findFirst.mockResolvedValue({ id: 'q-1' }));

    it('should only change open quotes', async () => {
      tx.quote.updateMany.mockResolvedValue({ count: 1 });

      await service.update('q-1', 'user-1', { lineItems: [item] });
      await service.send('q-1', 'user-1');
      await service.cancel('q-1', 'user-1');

      expect(tx.quote.updateMany.mock.calls.map(([args]) => args)).toEqual([
        { where: open, data: { totalAmount: 1000 } },
        { where: open, data: { status: 'SENT' } },
        { where: open, data: { status: 'CANCELLED' } },
      ]);
    });

    it('should refuse to edit, send or cancel a final quote', async () => {
      tx.quote.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.update('q-1', 'user-1', { lineItems: [item] })).rejects.toThrow('final');
      await expect(service.send('q-1', 'user-1')).rejects.toThrow('final');
      await expect(service.cancel('q-1', 'user-1')).rejects.toThrow('final');
      expect(tx.quoteLineItem.deleteMany).not.toHaveBeenCalled();
    });
  });
});
