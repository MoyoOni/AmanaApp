import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, QuoteStatus, RequestCheck, RequestStatus, VendorStatus, VendorTier } from '@prisma/client';
import { QUOTE_APPROVAL_REQUEST_STATUSES, REQUEST_REVIEW_STATUSES } from '@amana/core';

import { PrismaService } from '../../db/prisma.service';
import { BLOCKED_VENDOR_STATUSES } from '../auth/account-access';
import { earliestValidDate, isAfterDay } from '../quotes/quote-validity';
import { SUBMITTED_REQUESTS } from '../requests/submitted-requests';
import type { InviteVendorsDto, ReviewRequestDto, ShareQuotesDto } from './dto/sourcing.dto';

const TIER_ORDER: VendorTier[] = [VendorTier.GOLD, VendorTier.SILVER, VendorTier.BRONZE];

// From the vendor list to the quotes the buyer sees (Runbook 3.2)
@Injectable()
export class SourcingService {
  constructor(private readonly prisma: PrismaService) {}

  async getRequest(id: string) {
    const request = await this.prisma.request.findFirst({
      where: { id, AND: SUBMITTED_REQUESTS },
      omit: { internalNotes: false },
      include: {
        items: { orderBy: { position: 'asc' } },
        attachments: true,
        buyer: { select: { name: true } },
        bundle: { select: { name: true } },
        rfqs: { include: { vendor: { select: { legalName: true, status: true } } }, orderBy: { sentAt: 'asc' } },
        quotes: {
          // A draft is still private to its vendor
          where: { status: { not: QuoteStatus.DRAFT } },
          omit: { adminNotes: false, rejectionReason: false },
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

  async reviewRequest(id: string, { items, checks }: ReviewRequestDto) {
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
      await tx.request.updateMany({ where: { id, status: RequestStatus.SUBMITTED }, data: { status: RequestStatus.UNDER_REVIEW } });
    });
    return this.getRequest(id);
  }

  async markReady(id: string) {
    const { count } = await this.prisma.request.updateMany({
      where: {
        id,
        status: { in: [RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW] },
        checks: { hasEvery: Object.values(RequestCheck) },
        items: { some: {} },
      },
      data: { status: RequestStatus.SOURCING },
    });
    const request = await this.getRequest(id);
    if (count === 0) throw new BadRequestException('List at least one item and finish the checklist first');
    return request;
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

  async inviteVendors(requestId: string, { vendorIds, deadline, notes }: InviteVendorsDto) {
    if (deadline < earliestValidDate()) throw new BadRequestException('The deadline cannot be in the past');

    await this.prisma.$transaction(async (tx) => {
      const { category } = await this.lockOpenRequest(tx, requestId);
      const invitable = await tx.vendor.count({
        where: {
          id: { in: vendorIds }, status: VendorStatus.APPROVED, categories: { has: category }, userId: { not: null },
        },
      });
      if (invitable !== vendorIds.length) {
        throw new BadRequestException('Only approved vendors who serve this category and have a login can be invited');
      }

      // Inviting again moves the deadline
      for (const vendorId of vendorIds) {
        await tx.rFQ.upsert({
          where: { requestId_vendorId: { requestId, vendorId } },
          create: { requestId, vendorId, deadline, notes },
          update: { deadline, notes },
        });
      }
      await tx.request.updateMany({
        where: { id: requestId, status: { in: [RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW] } },
        data: { status: RequestStatus.SOURCING },
      });
    });
    return this.getRequest(requestId);
  }

  // Replaces the whole choice, so a quote that is left out is hidden from the buyer again
  async shareQuotes(requestId: string, { quoteIds, recommendedId }: ShareQuotesDto) {
    if (recommendedId && !quoteIds.includes(recommendedId)) {
      throw new BadRequestException('The recommended quote must be one of the quotes the buyer sees');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.lockOpenRequest(tx, requestId);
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
      await tx.quote.updateMany({ where: { ...shareable, sharedAt: null }, data: { sharedAt: new Date() } });
      if (recommendedId) await tx.quote.update({ where: { id: recommendedId }, data: { isRecommended: true } });
      await tx.request.update({ where: { id: requestId }, data: { status: RequestStatus.QUOTED } });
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
    return tx.request.findUniqueOrThrow({ where: { id }, select: { category: true } });
  }
}
