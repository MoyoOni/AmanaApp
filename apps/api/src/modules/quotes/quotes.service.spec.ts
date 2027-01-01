import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { PrismaService } from '../../db/prisma.service';

import { QuotesService } from './quotes.service';

describe('QuotesService vendor ownership', () => {
  const prisma = {
    vendor: { findUnique: jest.fn() },
    request: { findUnique: jest.fn() },
    quote: { create: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
  };
  const data = { requestId: 'req-1', totalAmount: 100, validUntil: new Date(), lineItems: [] };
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
});
