import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, ProcurementCategory } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

import { RequestsService } from './requests.service';

describe('RequestsService', () => {
  const notifications = { tellAboutOrder: jest.fn(), tellAboutRequest: jest.fn() };
  const prisma = {
    $transaction: (run: (client: unknown) => Promise<unknown>) => run(prisma),
    statusChange: { create: jest.fn() },
    bundle: { count: jest.fn() },
    quote: { updateMany: jest.fn() },
    request: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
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
      providers: [RequestsService, { provide: PrismaService, useValue: prisma }, { provide: NotificationsService, useValue: notifications }],
    }).compile();
    service = moduleRef.get(RequestsService);
  });

  it('should link the bundle a request is based on', async () => {
    prisma.request.create.mockResolvedValue({ id: 'req-1' });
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

  it('should save an incomplete draft', async () => {
    await service.createDraft('buyer-1', { description: 'Speakers' });

    expect(prisma.request.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ buyerId: 'buyer-1', description: 'Speakers', deliveryCity: '', status: 'DRAFT' }),
    });
  });

  describe('when the same request is sent again', () => {
    const id = '0b6f3f0e-6f0e-4b57-9f43-0d2f0f6d8a11';

    beforeEach(() => {
      prisma.bundle.count.mockResolvedValue(1);
      prisma.request.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: '6' }),
      );
    });

    it('should save it over the first one instead of creating a second', async () => {
      prisma.request.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
      prisma.request.findFirst.mockResolvedValue({ id });

      await expect(service.create('buyer-1', { ...dto, id })).resolves.toEqual({ id });
      expect(prisma.request.updateMany).toHaveBeenLastCalledWith({
        where: { id, buyerId: 'buyer-1', status: 'SUBMITTED' },
        data: expect.objectContaining({ description: 'Speakers' }),
      });
    });

    it('should do the same for a draft', async () => {
      prisma.request.updateMany.mockResolvedValue({ count: 1 });
      prisma.request.findFirst.mockResolvedValue({ id });

      await expect(service.createDraft('buyer-1', { id, description: 'Speakers' })).resolves.toEqual({ id });
    });

    it("should not reveal or change another buyer's request", async () => {
      prisma.request.updateMany.mockResolvedValue({ count: 0 });
      prisma.request.findFirst.mockResolvedValue(null);

      await expect(service.create('buyer-1', { ...dto, id })).rejects.toThrow(NotFoundException);
    });
  });

  it('should submit a draft and start its reply time', async () => {
    prisma.request.updateMany.mockResolvedValue({ count: 1 });
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1' });

    await service.update('req-1', 'buyer-1', dto);

    expect(prisma.request.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.request.updateMany).toHaveBeenCalledWith({
      where: { id: 'req-1', buyerId: 'buyer-1', status: 'DRAFT' },
      data: expect.objectContaining({ status: 'SUBMITTED', createdAt: expect.any(Date), budgetMin: null }),
    });
  });

  it('should only change a submitted request before review starts', async () => {
    prisma.request.updateMany.mockResolvedValue({ count: 0 });
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1' });

    await expect(service.update('req-1', 'buyer-1', dto)).rejects.toThrow(BadRequestException);
    expect(prisma.request.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'req-1', buyerId: 'buyer-1', status: 'SUBMITTED' },
      data: expect.not.objectContaining({ status: expect.anything() }),
    });
  });

  it("should not reveal another buyer's request", async () => {
    prisma.request.updateMany.mockResolvedValue({ count: 0 });
    prisma.request.findFirst.mockResolvedValue(null);

    await expect(service.updateDraft('req-1', 'buyer-2', {})).rejects.toThrow(NotFoundException);
  });

  it('should only reject an open quote on the own request', async () => {
    prisma.quote.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1' });

    await service.rejectQuote('req-1', 'quote-1', 'buyer-1', 'Too expensive');

    expect(prisma.quote.updateMany).toHaveBeenCalledWith({
      where: { id: 'quote-1', requestId: 'req-1', request: { buyerId: 'buyer-1' }, status: 'SENT', sharedAt: { not: null } },
      data: { status: 'REJECTED', rejectionReason: 'Too expensive' },
    });
    await expect(service.rejectQuote('req-1', 'quote-1', 'buyer-1', 'Late')).rejects.toThrow('no longer be rejected');
    expect(prisma.statusChange.create).toHaveBeenCalledTimes(1);
  });

  it('should pass on the changes a buyer asks for, and keep the quote open', async () => {
    prisma.quote.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1' });

    await service.askForChanges('req-1', 'quote-1', 'buyer-1', 'Lithium batteries');

    expect(prisma.quote.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'quote-1', requestId: 'req-1', status: 'SENT', sharedAt: { not: null },
        request: { buyerId: 'buyer-1', status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'SOURCING', 'QUOTED'] } },
      },
      data: { changeRequest: 'Lithium batteries' },
    });
    await expect(service.askForChanges('req-1', 'quote-1', 'buyer-1', 'Late')).rejects.toThrow('no longer be changed');
  });

  it('should cancel a request and record it', async () => {
    prisma.request.findFirst.mockResolvedValue({ status: 'QUOTED' });
    prisma.request.updateMany.mockResolvedValue({ count: 1 });

    await service.cancel('req-1', 'buyer-1');

    expect(prisma.request.findFirst.mock.calls[0][0].where).toEqual({
      id: 'req-1',
      buyerId: 'buyer-1',
      status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'SOURCING', 'QUOTED'] },
    });
    expect(prisma.request.updateMany).toHaveBeenCalledWith({ where: { id: 'req-1', status: 'QUOTED' }, data: { status: 'CANCELLED' } });
    expect(prisma.statusChange.create).toHaveBeenCalledWith({
      data: { requestId: 'req-1', actorId: 'buyer-1', fromStatus: 'QUOTED', toStatus: 'CANCELLED' },
    });
  });

  it('should not cancel a request with an order, or one that a quote was just approved on', async () => {
    prisma.request.findFirst.mockResolvedValueOnce(null).mockResolvedValue({ id: 'req-1', status: 'QUOTED' });
    await expect(service.cancel('req-1', 'buyer-1')).rejects.toThrow(BadRequestException);
    expect(prisma.request.updateMany).not.toHaveBeenCalled();

    prisma.request.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.cancel('req-1', 'buyer-1')).rejects.toThrow(BadRequestException);
    expect(prisma.statusChange.create).not.toHaveBeenCalled();
  });

  it("should not reveal another buyer's request when cancelling", async () => {
    prisma.request.findFirst.mockResolvedValue(null);
    await expect(service.cancel('req-1', 'buyer-2')).rejects.toThrow(NotFoundException);
  });

  it('should hide open quotes from blocked vendors, but keep the approved one', async () => {
    prisma.request.findFirst.mockResolvedValue({ id: 'req-1' });

    await service.findOne('req-1', 'buyer-1');

    const { where, include } = prisma.request.findFirst.mock.calls[0][0];
    expect(where).toEqual({ id: 'req-1', buyerId: 'buyer-1' });
    expect(include.quotes.where.OR).toEqual([
      { status: 'APPROVED' },
      { status: 'REJECTED', rejectionReason: { not: null } },
      { status: { in: ['SENT', 'EXPIRED'] }, sharedAt: { not: null }, NOT: { vendor: { status: { in: ['SUSPENDED', 'DEACTIVATED'] } } } },
    ]);
  });
});
