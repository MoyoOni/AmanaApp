import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, QuoteStatus, RequestCheck, RequestStatus, VendorStatus, VendorTier } from '@prisma/client';
import { QUOTE_APPROVAL_REQUEST_STATUSES, REQUEST_REVIEW_STATUSES } from '@amana/core';

import { PrismaService } from '../../db/prisma.service';
import { BLOCKED_VENDOR_STATUSES } from '../auth/account-access';
import { NotificationsService } from '../notifications/notifications.service';
import { earliestValidDate, isAfterDay } from '../quotes/quote-validity';
import { SUBMITTED_REQUESTS } from '../requests/submitted-requests';
import type { InviteVendorsDto, ReviewRequestDto, ShareQuotesDto } from './dto/sourcing.dto';

const TIER_ORDER: VendorTier[] = [VendorTier.GOLD, VendorTier.SILVER, VendorTier.BRONZE];

// From the vendor list to the quotes the buyer sees (Runbook 3.2)
@Injectable()
export class SourcingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async getRequest(id: string) {
    const request = await this.prisma.request.findFirst({
      where: { id, AND: SUBMITTED_REQUESTS },
      omit: { internalNotes: false },
      include: {
        items: { orderBy: { position: 'asc' } },
        attachments: true,
        orders: { select: { id: true, number: true, createdAt: true } },
        statusChanges: {
          include: { actor: { select: { name: true } }, quote: { select: { vendor: { select: { legalName: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
        buyer: { select: { name: true } },
        bundle: { select: { name: true } },
        rfqs: { include: { vendor: { select: { legalName: true, status: true } } }, orderBy: { sentAt: 'asc' } },
        quotes: {
          // A draft is still private to its vendor
          where: { status: { not: QuoteStatus.DRAFT } },
          omit: { adminNotes: false, rejectionReason: false, changeRequest: false },
          include: {
            lineItems: true,
            vendor: { select: { legalName: true, tier: true, onTimeRate: true, totalOrders: true, status: true } },
          },
          orderBy: { totalAmount: 'asc' },
        },
      },
    });
    if (!request) throw new NotFoundException('Request not found');

    const now = new Date();
    return {
      ...request,
      rfqs: request.rfqs.map((rfq) => ({ ...rfq, isLate: isAfterDay(rfq.respondedAt ?? now, rfq.deadline) })),
    };
  }

  async reviewRequest(id: string, { items, checks }: ReviewRequestDto, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.request.updateMany({
        where: { id, status: { in: [...REQUEST_REVIEW_STATUSES] } },
        data: { checks },
      });
      if (count === 0) {
        await this.getRequest(id);
        throw new BadRequestException('The items can no longer be changed, because the buyer already has quotes for them');
      }
      await tx.requestItem.deleteMany({ where: { requestId: id } });
      await tx.requestItem.createMany({ data: items.map((item, position) => ({ ...item, position, requestId: id })) });
      // From here the buyer can no longer change the request
      const { status } = await tx.request.findUniqueOrThrow({ where: { id }, select: { status: true } });
      if (status === RequestStatus.SUBMITTED) await this.moveRequest(tx, id, status, RequestStatus.UNDER_REVIEW, actorId);
    });
    return this.getRequest(id);
  }

  async markReady(id: string, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      // Saving a review has already moved the request to Under review
      const { count } = await tx.request.updateMany({
        where: {
          id,
          status: RequestStatus.UNDER_REVIEW,
          checks: { hasEvery: Object.values(RequestCheck) },
          items: { some: {} },
        },
        data: { updatedAt: new Date() },
      });
      if (count === 0) {
        await this.getRequest(id);
        throw new BadRequestException('List at least one item and finish the checklist first');
      }
      await this.moveRequest(tx, id, RequestStatus.UNDER_REVIEW, RequestStatus.SOURCING, actorId);
    });
    return this.getRequest(id);
  }

  async updateRequestNotes(id: string, internalNotes: string) {
    const { count } = await this.prisma.request.updateMany({ where: { id, AND: SUBMITTED_REQUESTS }, data: { internalNotes } });
    if (count === 0) throw new NotFoundException('Request not found');
    return { id, internalNotes };
  }

  async getSuitableVendors(requestId: string) {
    const request = await this.prisma.request.findFirst({
      where: { id: requestId, AND: SUBMITTED_REQUESTS },
      select: { category: true, deliveryCity: true, deliveryLga: true },
    });
    if (!request) throw new NotFoundException('Request not found');

    const vendors = await this.prisma.vendor.findMany({
      where: { status: VendorStatus.APPROVED, categories: { has: request.category } },
      select: { id: true, legalName: true, tier: true, regions: true, onTimeRate: true, totalOrders: true, userId: true },
      orderBy: { legalName: 'asc' },
    });

    // Regions are typed in by hand, so they only guide the order and never hide a vendor
    const places = [request.deliveryCity, request.deliveryLga].map((place) => place.trim().toLowerCase());
    return vendors
      .map(({ userId, ...vendor }) => ({
        ...vendor,
        servesArea: vendor.regions.some((region) => places.includes(region.trim().toLowerCase())),
        // Without a linked login, nobody could open the invitation
        canSignIn: userId !== null,
      }))
      .sort((a, b) => Number(b.servesArea) - Number(a.servesArea) || TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  }

  async inviteVendors(requestId: string, { vendorIds, deadline, notes }: InviteVendorsDto, actorId: string) {
    if (deadline < earliestValidDate()) throw new BadRequestException('The deadline cannot be in the past');

    await this.prisma.$transaction(async (tx) => {
      const { category, status } = await this.lockOpenRequest(tx, requestId);
      const invitable = await tx.vendor.count({
        where: {
          id: { in: vendorIds }, status: VendorStatus.APPROVED, categories: { has: category }, userId: { not: null },
        },
      });
      if (invitable !== vendorIds.length) {
        throw new BadRequestException('Only approved vendors who serve this category and have a login can be invited');
      }

      const invited = await tx.rFQ.findMany({ where: { requestId, vendorId: { in: vendorIds } }, select: { vendorId: true } });
      // Inviting again moves the deadline
      for (const vendorId of vendorIds) {
        await tx.rFQ.upsert({
          where: { requestId_vendorId: { requestId, vendorId } },
          create: { requestId, vendorId, deadline, notes },
          update: { deadline, notes },
        });
      }
      await this.notifications.tellAboutRequest(tx, requestId, {
        invitedVendorIds: vendorIds.filter((id) => !invited.some(({ vendorId }) => vendorId === id)),
      });
      if (status === RequestStatus.SUBMITTED || status === RequestStatus.UNDER_REVIEW) {
        await this.moveRequest(tx, requestId, status, RequestStatus.SOURCING, actorId);
      }
    });
    return this.getRequest(requestId);
  }

  // Replaces the whole choice, so a quote that is left out is hidden from the buyer again
  async shareQuotes(requestId: string, { quoteIds, recommendedId }: ShareQuotesDto, actorId: string) {
    if (recommendedId && !quoteIds.includes(recommendedId)) {
      throw new BadRequestException('The recommended quote must be one of the quotes the buyer sees');
    }

    await this.prisma.$transaction(async (tx) => {
      const { status } = await this.lockOpenRequest(tx, requestId);
      const open = { requestId, status: QuoteStatus.SENT };
      await tx.quote.updateMany({ where: open, data: { isRecommended: false } });
      await tx.quote.updateMany({ where: { ...open, id: { notIn: quoteIds } }, data: { sharedAt: null } });

      const shareable = {
        ...open,
        id: { in: quoteIds },
        validUntil: { gte: earliestValidDate() },
        vendor: { status: { notIn: BLOCKED_VENDOR_STATUSES } },
      };
      if ((await tx.quote.count({ where: shareable })) !== quoteIds.length) {
        throw new BadRequestException('One of these quotes has expired or is no longer available');
      }
      const added = await tx.quote.updateMany({ where: { ...shareable, sharedAt: null }, data: { sharedAt: new Date() } });
      if (added.count > 0) await this.notifications.tellAboutRequest(tx, requestId, { buyer: 'QUOTES_READY' });
      if (recommendedId) await tx.quote.update({ where: { id: recommendedId }, data: { isRecommended: true } });
      if (status !== RequestStatus.QUOTED) await this.moveRequest(tx, requestId, status, RequestStatus.QUOTED, actorId);
    });
    return this.getRequest(requestId);
  }

  async updateQuoteNotes(id: string, adminNotes: string) {
    const { count } = await this.prisma.quote.updateMany({ where: { id, status: { not: QuoteStatus.DRAFT } }, data: { adminNotes } });
    if (count === 0) throw new NotFoundException('Quote not found');
    return { id, adminNotes };
  }

  // Holds the row, so that the buyer cannot approve a quote while the choice is changing
  private async lockOpenRequest(tx: Prisma.TransactionClient, id: string) {
    const { count } = await tx.request.updateMany({
      where: { id, status: { in: [...QUOTE_APPROVAL_REQUEST_STATUSES] } },
      data: { updatedAt: new Date() },
    });
    if (count === 0) {
      await this.getRequest(id);
      throw new BadRequestException('This request no longer takes quotes');
    }
    return tx.request.findUniqueOrThrow({ where: { id }, select: { category: true, status: true } });
  }

  // Only inside a transaction that already holds the row
  private async moveRequest(
    tx: Prisma.TransactionClient, requestId: string, fromStatus: RequestStatus, toStatus: RequestStatus, actorId: string,
  ) {
    await tx.request.update({ where: { id: requestId }, data: { status: toStatus } });
    await tx.statusChange.create({ data: { requestId, actorId, fromStatus, toStatus } });
  }
}
