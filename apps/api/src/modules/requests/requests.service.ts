import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { QUOTE_APPROVAL_REQUEST_STATUSES } from '@amana/core';
import { Prisma, ProcurementCategory, QuoteStatus, RequestStatus, RequestUrgency } from '@prisma/client';

import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { BLOCKED_VENDOR_STATUSES } from '../auth/account-access';
import { NotificationsService } from '../notifications/notifications.service';
import type { CreateRequestDto } from './dto/create-request.dto';
import type { SaveDraftDto, UpdateDraftDto } from './dto/save-draft.dto';
import type { UpdateRequestDto } from './dto/update-request.dto';

// A save replaces every field, so one the buyer cleared is cleared here too
const requestFields = (dto: UpdateDraftDto) => ({
  category: dto.category ?? ProcurementCategory.OTHER,
  subCategory: dto.subCategory ?? null,
  description: dto.description ?? '',
  deliveryCity: dto.deliveryCity ?? '',
  deliveryLga: dto.deliveryLga ?? '',
  deliveryAddress: dto.deliveryAddress ?? '',
  urgency: dto.urgency ?? RequestUrgency.FLEXIBLE,
  budgetMin: dto.budgetMin ?? null,
  budgetMax: dto.budgetMax ?? null,
});

// The first attempt arrived, but its reply did not
const isAlreadySaved = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(buyerId: string, dto: CreateRequestDto) {
    await this.assertBundleOffered(dto.bundleId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.request.create({
          data: { id: dto.id, ...requestFields(dto), buyerId, bundleId: dto.bundleId, status: RequestStatus.SUBMITTED },
        });
        await this.notifications.tellAboutRequest(tx, request.id, { staff: 'REQUEST_SUBMITTED' });
        return request;
      });
    } catch (error) {
      if (dto.id && isAlreadySaved(error)) return this.update(dto.id, buyerId, dto);
      throw error;
    }
  }

  async createDraft(buyerId: string, dto: SaveDraftDto) {
    await this.assertBundleOffered(dto.bundleId);
    try {
      return await this.prisma.request.create({
        data: { id: dto.id, ...requestFields(dto), buyerId, bundleId: dto.bundleId, status: RequestStatus.DRAFT },
      });
    } catch (error) {
      if (dto.id && isAlreadySaved(error)) return this.updateDraft(dto.id, buyerId, dto);
      throw error;
    }
  }

  async updateDraft(id: string, buyerId: string, dto: UpdateDraftDto) {
    const { count } = await this.prisma.request.updateMany({
      where: { id, buyerId, status: RequestStatus.DRAFT },
      data: requestFields(dto),
    });
    if (count === 0) await this.refuseUpdate(id, buyerId, 'This request has already been submitted');
    return this.findOne(id, buyerId);
  }

  async update(id: string, buyerId: string, dto: UpdateRequestDto) {
    const submitted = await this.prisma.request.updateMany({
      where: { id, buyerId, status: RequestStatus.DRAFT },
      // Reply times are counted from createdAt, so time spent as a draft must not count
      data: { ...requestFields(dto), status: RequestStatus.SUBMITTED, createdAt: new Date() },
    });
    if (submitted.count > 0) {
      await this.prisma.$transaction((tx) => this.notifications.tellAboutRequest(tx, id, { staff: 'REQUEST_SUBMITTED' }));
    } else {
      const edited = await this.prisma.request.updateMany({
        where: { id, buyerId, status: RequestStatus.SUBMITTED },
        data: requestFields(dto),
      });
      if (edited.count === 0) {
        await this.refuseUpdate(id, buyerId, 'This request can no longer be changed, because Amana has started to review it');
      }
    }
    return this.findOne(id, buyerId);
  }

  // From approval on there is an order, which is cancelled instead
  async cancel(id: string, buyerId: string) {
    const count = await this.prisma.$transaction(async (tx) => {
      const request = await tx.request.findFirst({
        where: { id, buyerId, status: { in: [...QUOTE_APPROVAL_REQUEST_STATUSES] } },
        select: { status: true },
      });
      if (!request) return 0;
      // Conditional, so that a quote approved at the same moment keeps its request
      const cancelled = await tx.request.updateMany({
        where: { id, status: request.status },
        data: { status: RequestStatus.CANCELLED },
      });
      if (cancelled.count > 0) {
        await tx.statusChange.create({
          data: { requestId: id, actorId: buyerId, fromStatus: request.status, toStatus: RequestStatus.CANCELLED },
        });
        await this.notifications.tellAboutRequest(tx, id, { staff: 'REQUEST_CANCELLED' });
      }
      return cancelled.count;
    });
    if (count === 0) await this.refuseUpdate(id, buyerId, 'This request can no longer be cancelled');
    return this.findOne(id, buyerId);
  }

  async rejectQuote(id: string, quoteId: string, buyerId: string, reason: string) {
    const count = await this.prisma.$transaction(async (tx) => {
      // Conditional, so that a quote approved at the same moment cannot be rejected
      const rejected = await tx.quote.updateMany({
        where: { id: quoteId, requestId: id, request: { buyerId }, status: QuoteStatus.SENT, sharedAt: { not: null } },
        data: { status: QuoteStatus.REJECTED, rejectionReason: reason },
      });
      if (rejected.count > 0) {
        await tx.statusChange.create({
          data: { requestId: id, quoteId, actorId: buyerId, fromStatus: QuoteStatus.SENT, toStatus: QuoteStatus.REJECTED },
        });
        await this.notifications.tellAboutRequest(tx, id, { staff: 'QUOTE_REJECTED' });
      }
      return rejected.count;
    });
    if (count === 0) await this.refuseUpdate(id, buyerId, 'This quote can no longer be rejected');
    return this.findOne(id, buyerId);
  }

  // The quote stays open: the buyer may still approve it as it is. Staff decide whether it goes back to the vendor.
  async askForChanges(id: string, quoteId: string, buyerId: string, changes: string) {
    const count = await this.prisma.$transaction(async (tx) => {
      const asked = await tx.quote.updateMany({
        where: {
          id: quoteId,
          requestId: id,
          request: { buyerId, status: { in: [...QUOTE_APPROVAL_REQUEST_STATUSES] } },
          status: QuoteStatus.SENT,
          sharedAt: { not: null },
        },
        data: { changeRequest: changes },
      });
      if (asked.count > 0) await this.notifications.tellAboutRequest(tx, id, { staff: 'QUOTE_CHANGES_ASKED' });
      return asked.count;
    });
    if (count === 0) await this.refuseUpdate(id, buyerId, 'This quote can no longer be changed');
    return this.findOne(id, buyerId);
  }

  async findAll(buyerId: string) {
    return this.prisma.request.findMany({
      where: { buyerId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { quotes: { where: { sharedAt: { not: null } } } } } },
    });
  }

  async findOne(id: string, buyerId: string) {
    const request = await this.prisma.request.findFirst({
      where: { id, buyerId },
      include: {
        quotes: {
          where: {
            OR: [
              { status: 'APPROVED' },
              // Only the ones the buyer rejected, not those staff took back
              { status: 'REJECTED', rejectionReason: { not: null } },
              // Amana chooses which of the vendors' quotes the buyer sees
              { status: { in: ['SENT', 'EXPIRED'] }, sharedAt: { not: null }, NOT: { vendor: { status: { in: BLOCKED_VENDOR_STATUSES } } } },
            ],
          },
          omit: { rejectionReason: false, changeRequest: false },
          include: { lineItems: true, vendor: BUYER_VENDOR_VIEW },
          orderBy: { isRecommended: 'desc' },
        },
        attachments: true,
        bundle: { select: { id: true, name: true } },
      },
    });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  private async assertBundleOffered(bundleId?: string) {
    if (!bundleId) return;
    const bundles = await this.prisma.bundle.count({ where: { id: bundleId, isActive: true } });
    if (bundles === 0) throw new BadRequestException('This bundle is no longer available');
  }

  private async refuseUpdate(id: string, buyerId: string, reason: string): Promise<never> {
    await this.findOne(id, buyerId);
    throw new BadRequestException(reason);
  }
}
