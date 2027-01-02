import { Test } from '@nestjs/testing';

import { PrismaService } from '../../db/prisma.service';

import { ReportingService } from './reporting.service';

describe('ReportingService', () => {
  const prisma = { request: { findMany: jest.fn() } };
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
    const from = new Date('2027-01-01');
    const to = new Date('2027-01-31');

    await service.getTopCategoriesReport(from, to);

    expect(prisma.request.findMany.mock.calls[0][0].where).toEqual({
      status: { not: 'DRAFT' },
      createdAt: { gte: from, lte: to },
    });
  });
});
