import { Test } from '@nestjs/testing';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

import { SourcingService } from './sourcing.service';

describe('SourcingService', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  const tx = {
    statusChange: { create: jest.fn() },
    requestItem: { deleteMany: jest.fn(), createMany: jest.fn() },
    request: { updateMany: jest.fn(), findUniqueOrThrow: jest.fn(), update: jest.fn() },
    vendor: { count: jest.fn() },
    rFQ: { upsert: jest.fn(), findMany: jest.fn() },
    quote: { updateMany: jest.fn(), count: jest.fn(), update: jest.fn() },
  };
  const prisma = {
    $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    request: { findFirst: jest.fn(), updateMany: jest.fn() },
    vendor: { findMany: jest.fn() },
    quote: { updateMany: jest.fn() },
  };
  const deadline = new Date('2027-03-10T00:00:00Z');
  let service: SourcingService;

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: new Date('2027-03-10T15:00:00Z') });
    tx.request.updateMany.mockResolvedValue({ count: 1 });
    tx.rFQ.findMany.mockResolvedValue([]);
    tx.quote.updateMany.mockResolvedValue({ count: 1 });
    tx.request.findUniqueOrThrow.mockResolvedValue({ category: 'AV_SOUND', status: 'SUBMITTED' });
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1', category: 'AV_SOUND', deliveryCity: 'Lagos', deliveryLga: 'Ikeja', rfqs: [], quotes: [] });
    const moduleRef = await Test.createTestingModule({
      providers: [SourcingService, { provide: PrismaService, useValue: prisma }, { provide: NotificationsService, useValue: notifications }],
    }).compile();
    service = moduleRef.get(SourcingService);
  });

  afterEach(() => jest.useRealTimers());

  describe('review', () => {
    const items = [{ description: 'Speaker', quantity: 2, unit: 'pcs' }, { description: 'Cable', quantity: 30, unit: 'm' }];

    it('should save the items in order and take the request into review', async () => {
      await service.reviewRequest('req-1', { items, checks: ['SPECIFICATIONS'] }, 'admin-1');

      expect(tx.requestItem.deleteMany).toHaveBeenCalledWith({ where: { requestId: 'req-1' } });
      expect(tx.requestItem.createMany.mock.calls[0][0].data).toEqual([
        { ...items[0], position: 0, requestId: 'req-1' },
        { ...items[1], position: 1, requestId: 'req-1' },
      ]);
      expect(tx.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'UNDER_REVIEW' } });
      expect(tx.statusChange.create).toHaveBeenCalledWith({
        data: { requestId: 'req-1', actorId: 'admin-1', fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW' },
      });
    });

    it('should keep the items once the buyer has quotes', async () => {
      tx.request.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.reviewRequest('req-1', { items, checks: [] }, 'admin-1')).rejects.toThrow('can no longer be changed');
      expect(tx.requestItem.deleteMany).not.toHaveBeenCalled();
    });

    it('should move to sourcing only with items and a finished checklist', async () => {
      tx.request.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });

      await service.markReady('req-1', 'admin-1');

      expect(tx.request.updateMany.mock.calls[0][0].where).toEqual({
        id: 'req-1',
        status: 'UNDER_REVIEW',
        checks: { hasEvery: ['UNITS_AND_QUANTITIES', 'SPECIFICATIONS', 'NOTHING_MISSING'] },
        items: { some: {} },
      });
      expect(tx.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'SOURCING' } });
      await expect(service.markReady('req-1', 'admin-1')).rejects.toThrow('finish the checklist');
    });
  });

  describe('invitations', () => {
    it('should put vendors in the area first, then the higher tiers', async () => {
      const vendor = { regions: ['Abuja'], tier: 'GOLD', userId: 'u' };
      prisma.vendor.findMany.mockResolvedValue([
        { ...vendor, id: 'far-silver', tier: 'SILVER' },
        { ...vendor, id: 'far-gold' },
        { ...vendor, id: 'near-bronze', tier: 'BRONZE', regions: [' lagos '], userId: null },
      ]);

      const vendors = await service.getSuitableVendors('req-1');

      expect(vendors.map(({ id }) => id)).toEqual(['near-bronze', 'far-gold', 'far-silver']);
      expect(vendors[0]).toMatchObject({ servesArea: true, canSignIn: false });
      expect(prisma.vendor.findMany.mock.calls[0][0].where).toEqual({ status: 'APPROVED', categories: { has: 'AV_SOUND' } });
    });

    it('should invite vendors and move the request to sourcing', async () => {
      tx.vendor.count.mockResolvedValue(2);

      await service.inviteVendors('req-1', { vendorIds: ['v-1', 'v-2'], deadline }, 'admin-1');

      expect(tx.rFQ.upsert).toHaveBeenCalledTimes(2);
      expect(tx.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'SOURCING' } });
    });

    it('should refuse vendors who do not qualify, and invite nobody', async () => {
      tx.vendor.count.mockResolvedValue(1);

      await expect(service.inviteVendors('req-1', { vendorIds: ['v-1', 'v-2'], deadline }, 'admin-1')).rejects.toThrow('Only approved vendors');

      expect(tx.vendor.count).toHaveBeenCalledWith({
        where: { id: { in: ['v-1', 'v-2'] }, status: 'APPROVED', categories: { has: 'AV_SOUND' }, userId: { not: null } },
      });
      expect(tx.rFQ.upsert).not.toHaveBeenCalled();
    });

    it('should refuse a past deadline and a request that is already decided', async () => {
      await expect(
        service.inviteVendors('req-1', { vendorIds: ['v-1'], deadline: new Date('2027-03-09T00:00:00Z') }, 'admin-1'),
      ).rejects.toThrow('in the past');

      tx.request.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.inviteVendors('req-1', { vendorIds: ['v-1'], deadline }, 'admin-1')).rejects.toThrow('no longer takes quotes');
    });

    it('should mark replies after the last day as late', async () => {
      const yesterday = new Date('2027-03-09T00:00:00Z');
      prisma.request.findFirst.mockResolvedValue({
        rfqs: [
          { deadline, respondedAt: null },
          { deadline: yesterday, respondedAt: null },
          { deadline: yesterday, respondedAt: new Date('2027-03-09T23:00:00Z') },
        ],
      });

      const { rfqs } = await service.getRequest('req-1');

      expect(rfqs.map(({ isLate }) => isLate)).toEqual([false, true, false]);
    });
  });

  describe('shared quotes', () => {
    it('should show the buyer the chosen quotes only', async () => {
      tx.quote.count.mockResolvedValue(2);

      await service.shareQuotes('req-1', { quoteIds: ['q-1', 'q-2'], recommendedId: 'q-2' }, 'admin-1');

      const open = { requestId: 'req-1', status: 'SENT' };
      expect(tx.quote.updateMany).toHaveBeenCalledWith({ where: { ...open, id: { notIn: ['q-1', 'q-2'] } }, data: { sharedAt: null } });
      expect(tx.quote.updateMany).toHaveBeenLastCalledWith({
        where: expect.objectContaining({ ...open, id: { in: ['q-1', 'q-2'] }, sharedAt: null }),
        data: { sharedAt: expect.any(Date) },
      });
      expect(tx.quote.update).toHaveBeenCalledWith({ where: { id: 'q-2' }, data: { isRecommended: true } });
      expect(tx.request.update).toHaveBeenCalledWith({ where: { id: 'req-1' }, data: { status: 'QUOTED' } });
    });

    it('should refuse a quote that is expired, changed or from another request', async () => {
      tx.quote.count.mockResolvedValue(1);

      await expect(service.shareQuotes('req-1', { quoteIds: ['q-1', 'q-2'] }, 'admin-1')).rejects.toThrow('no longer available');
      expect(tx.request.update).not.toHaveBeenCalled();
    });

    it('should refuse to recommend a quote the buyer cannot see', async () => {
      await expect(service.shareQuotes('req-1', { quoteIds: ['q-1'], recommendedId: 'q-9' }, 'admin-1')).rejects.toThrow('must be one of');
    });
  });
});
