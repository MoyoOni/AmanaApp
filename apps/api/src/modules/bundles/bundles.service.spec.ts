import { Test } from '@nestjs/testing';

import { PrismaService } from '../../db/prisma.service';

import { BundlesService } from './bundles.service';

describe('BundlesService', () => {
  const prisma = { bundle: { findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() } };
  let service: BundlesService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [BundlesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(BundlesService);
  });

  it('should offer only active bundles unless asked otherwise', async () => {
    await service.findAll();
    await service.findAll('AV_SOUND', 'Basic', false);
    await service.getBundlesForCategory('AV_SOUND');

    expect(prisma.bundle.findMany.mock.calls.map(([query]) => query.where)).toEqual([
      { isActive: true },
      { isActive: false, category: 'AV_SOUND', tier: 'Basic' },
      { isActive: true, category: 'AV_SOUND' },
    ]);
  });

  it('should report a missing bundle', async () => {
    prisma.bundle.findUnique.mockResolvedValue(null);

    await expect(service.findOne('nothing')).rejects.toThrow('Bundle not found');
  });

  it('should change only what was sent, including switching it off', async () => {
    await service.update('bundle-1', { priceMinNgn: 5000, isActive: false });

    expect(prisma.bundle.update).toHaveBeenCalledWith({
      where: { id: 'bundle-1' },
      data: { priceMinNgn: 5000, isActive: false },
    });
  });

  it('should save and clear the details buyers see', async () => {
    await service.update('bundle-1', { addOns: [], capacity: '150 to 300 seats', notIncluded: '' });

    expect(prisma.bundle.update).toHaveBeenCalledWith({
      where: { id: 'bundle-1' },
      data: { addOns: [], capacity: '150 to 300 seats', notIncluded: '' },
    });
  });

  it('should retire a bundle instead of deleting it, because requests point to it', async () => {
    await service.remove('bundle-1');

    expect(prisma.bundle.update).toHaveBeenCalledWith({ where: { id: 'bundle-1' }, data: { isActive: false } });
  });
});
