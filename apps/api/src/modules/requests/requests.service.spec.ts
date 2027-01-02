import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ProcurementCategory } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';

import { RequestsService } from './requests.service';

describe('RequestsService', () => {
  const prisma = {
    bundle: { count: jest.fn() },
    request: { create: jest.fn(), findFirst: jest.fn() },
  };
  const dto = {
    category: ProcurementCategory.AV_SOUND,
    description: 'Speakers',
    deliveryCity: 'Lagos',
    deliveryLga: 'Ikeja',
    deliveryAddress: '1 Road',
    bundleId: 'bundle-1',
  };
  let service: RequestsService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [RequestsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(RequestsService);
  });

  it('should link the bundle a request is based on', async () => {
    prisma.bundle.count.mockResolvedValue(1);

    await service.create('buyer-1', dto);

    expect(prisma.request.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ buyerId: 'buyer-1', bundleId: 'bundle-1', status: 'SUBMITTED' }),
    });
  });

  it('should refuse a bundle that is missing or retired', async () => {
    prisma.bundle.count.mockResolvedValue(0);

    await expect(service.create('buyer-1', dto)).rejects.toThrow(BadRequestException);
    expect(prisma.request.create).not.toHaveBeenCalled();
  });

  it('should hide open quotes from blocked vendors, but keep the approved one', async () => {
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1' });

    await service.findOne('req-1', 'buyer-1');

    const { where, include } = prisma.request.findFirst.mock.calls[0][0];
    expect(where).toEqual({ id: 'req-1', buyerId: 'buyer-1' });
    expect(include.quotes.where.OR).toEqual([
      { status: 'APPROVED' },
      { status: 'SENT', NOT: { vendor: { status: { in: ['SUSPENDED', 'DEACTIVATED'] } } } },
    ]);
  });
});
