import { BadRequestException, Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OPEN_QUOTE_STATUSES, QUOTE_APPROVAL_REQUEST_STATUSES } from '@amana/core';
import { hideContacts } from '../../common/interceptors/hide-contacts.interceptor';
import { PrismaService } from '../../db/prisma.service';
import { Prisma, QuoteStatus, RequestStatus, VendorStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { earliestValidDate } from './quote-validity';

// The largest amount the database column can hold
const MAX_AMOUNT_NGN = 2_147_483_647;

const isOpenForQuotes = (status: RequestStatus) => QUOTE_APPROVAL_REQUEST_STATUSES.some((open) => open === status);

interface LineItemInput {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  notes?: string;
}

// The total always comes from the items, never from the client
function priceLineItems(items: LineItemInput[]) {
  const lineItems = items.map((item) => {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than 0');
    }
    if (!Number.isInteger(item.unitPrice) || item.unitPrice < 0) {
      throw new BadRequestException('Unit price must be a whole naira amount and cannot be negative');
    }
    return {
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      totalPrice: Math.round(item.quantity * item.unitPrice),
      notes: item.notes,
    };
  });

  const totalAmount = lineItems.reduce((sum, item) => sum + item.totalPrice, 0);
  if (totalAmount <= 0) throw new BadRequestException('The quote total must be greater than 0');
  if (totalAmount > MAX_AMOUNT_NGN) throw new BadRequestException('The quote total is too large');
  return { lineItems, totalAmount };
}

@Injectable()
export class QuotesService {
  private readonly logger = new Logger(QuotesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // Hourly, so that one missed run does not leave quotes open for another day
  @Cron(CronExpression.EVERY_HOUR)
  async expireOverdueQuotes() {
    const { count } = await this.prisma.quote.updateMany({
      where: { status: QuoteStatus.SENT, validUntil: { lt: earliestValidDate() } },
      data: { status: QuoteStatus.EXPIRED },
    });
    if (count > 0) this.logger.log(`Expired ${count} quotes`);
  }

  async createForVendor(userId: string, data: {
    requestId: string;
    validUntil: Date;
    deliveryWindowStart?: Date | null;
    deliveryWindowEnd?: Date | null;
    paymentTerms?: string;
    lineItems: LineItemInput[];
    buyerNotes?: string;
    isDraft?: boolean;
  }) {
    const { lineItems, totalAmount } = priceLineItems(data.lineItems);

    const vendor = await this.prisma.vendor.findUnique({ where: { userId }, select: { id: true } });
    if (!vendor) throw new ForbiddenException('No vendor profile is linked to your account');
    const rfq = await this.findOpenInvitation(data.requestId, userId);

    // Create the quote with line items
    const quote = await this.prisma.quote.create({
      data: {
        requestId: data.requestId,
        vendorId: vendor.id,
        totalAmount,
        validUntil: data.validUntil,
        deliveryWindowStart: data.deliveryWindowStart,
        deliveryWindowEnd: data.deliveryWindowEnd,
        paymentTerms: data.paymentTerms,
        buyerNotes: data.buyerNotes,
        status: data.isDraft ? QuoteStatus.DRAFT : QuoteStatus.SENT,
        lineItems: {
          create: lineItems,
        },
      },
      include: {
        lineItems: true,
      },
    });

    if (!data.isDraft) {
      await this.markResponded(this.prisma, rfq.id);
      await this.prisma.$transaction((tx) => this.notifications.tellAboutRequest(tx, data.requestId, { staff: 'QUOTE_RECEIVED' }));
    }

    return quote;
  }

  async findInvitations(userId: string) {
    const rfqs = await this.prisma.rFQ.findMany({
      where: { vendor: { userId } },
      select: {
        id: true, sentAt: true, deadline: true, notes: true, respondedAt: true,
        // No budget, buyer name or street address: the vendor only needs what it takes to price the work
        request: {
          select: {
            id: true, number: true, category: true, subCategory: true, description: true,
            deliveryCity: true, deliveryLga: true, urgency: true, status: true,
            items: { select: { id: true, description: true, quantity: true, unit: true, specification: true }, orderBy: { position: 'asc' } },
            attachments: {
              where: { sharedWithVendors: true },
              select: { id: true, fileName: true, sizeBytes: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
            quotes: { where: { vendor: { userId } }, select: { id: true, status: true }, orderBy: { createdAt: 'desc' } },
          },
        },
      },
      orderBy: { deadline: 'desc' },
    });
    return rfqs.map(({ request: { status, quotes, ...request }, ...rfq }) => ({
      ...rfq, request, quotes, isOpen: isOpenForQuotes(status),
    }));
  }

  async findByVendor(userId: string, status?: QuoteStatus) {
    return this.prisma.quote.findMany({
      where: {
        vendor: { userId },
        ...(status && { status }),
      },
      include: {
        request: {
          omit: { budgetMin: true, budgetMax: true },
          include: {
            buyer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        lineItems: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByIdAndVendor(id: string, userId: string) {
    const quote = await this.prisma.quote.findFirst({
      where: { id, vendor: { userId } },
      omit: { changeRequest: false },
      include: {
        request: {
          omit: { budgetMin: true, budgetMax: true },
          include: {
            buyer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        lineItems: true,
      },
    });

    if (!quote) {
      throw new NotFoundException(`Quote with id ${id} not found for vendor`);
    }

    // The vendor hears about it once staff have read it and sent the quote back
    const isReturned = quote.status === QuoteStatus.DRAFT && quote.changeRequest;
    return { ...quote, changeRequest: isReturned ? hideContacts(isReturned) : null };
  }

  async update(id: string, userId: string, data: {
    validUntil?: Date;
    deliveryWindowStart?: Date | null;
    deliveryWindowEnd?: Date | null;
    paymentTerms?: string;
    lineItems?: LineItemInput[];
    buyerNotes?: string;
  }) {
    // Check if the quote belongs to the vendor
    const existingQuote = await this.prisma.quote.findFirst({
      where: { id, vendor: { userId } },
    });

    if (!existingQuote) {
      throw new ForbiddenException('Cannot update quote that does not belong to you');
    }

    const priced = data.lineItems && priceLineItems(data.lineItems);

    // Prepare update data
    const updateData: Prisma.QuoteUpdateManyMutationInput = {};
    
    if (priced) updateData.totalAmount = priced.totalAmount;
    if (data.validUntil) updateData.validUntil = data.validUntil;
    if (data.deliveryWindowStart !== undefined) updateData.deliveryWindowStart = data.deliveryWindowStart;
    if (data.deliveryWindowEnd !== undefined) updateData.deliveryWindowEnd = data.deliveryWindowEnd;
    if (data.paymentTerms !== undefined) updateData.paymentTerms = data.paymentTerms;
    if (data.buyerNotes !== undefined) updateData.buyerNotes = data.buyerNotes;

    // Update the quote
    const updatedQuote = await this.prisma.$transaction(async (tx) => {
      // First update the quote. Once the buyer can see it, its terms must not change under them.
      await this.updateOpenQuote(tx, id, updateData, { sharedAt: null });

      // Then handle line items if provided
      if (priced) {
        // Delete existing line items
        await tx.quoteLineItem.deleteMany({
          where: { quoteId: id },
        });

        // Create new line items
        await tx.quoteLineItem.createMany({
          data: priced.lineItems.map((item) => ({ quoteId: id, ...item })),
        });
      }

      // Return the updated quote with line items
      return tx.quote.findUnique({
        where: { id },
        include: { lineItems: true },
      });
    });

    return updatedQuote;
  }

  async send(id: string, userId: string) {
    // Verify the quote belongs to the vendor
    const quote = await this.prisma.quote.findFirst({
      where: { id, vendor: { userId } },
    });

    if (!quote) {
      throw new ForbiddenException('Cannot send quote that does not belong to you');
    }
    const rfq = await this.findOpenInvitation(quote.requestId, userId);

    return this.prisma.$transaction(async (tx) => {
      await this.updateOpenQuote(tx, id, { status: QuoteStatus.SENT, ...(quote.status === QuoteStatus.DRAFT && { changeRequest: null }) });
      await tx.statusChange.create({
        data: { requestId: quote.requestId, quoteId: id, actorId: userId, fromStatus: quote.status, toStatus: QuoteStatus.SENT },
      });
      await this.markResponded(tx, rfq.id);
      if (quote.status === QuoteStatus.DRAFT) await this.notifications.tellAboutRequest(tx, quote.requestId, { staff: 'QUOTE_RECEIVED' });
      return tx.quote.findUnique({ where: { id } });
    });
  }

  async cancel(id: string, userId: string) {
    // Verify the quote belongs to the vendor
    const quote = await this.prisma.quote.findFirst({
      where: { id, vendor: { userId } },
    });

    if (!quote) {
      throw new ForbiddenException('Cannot cancel quote that does not belong to you');
    }

    return this.prisma.$transaction(async (tx) => {
      await this.updateOpenQuote(tx, id, { status: QuoteStatus.CANCELLED });
      await tx.statusChange.create({
        data: { requestId: quote.requestId, quoteId: id, actorId: userId, fromStatus: quote.status, toStatus: QuoteStatus.CANCELLED },
      });
      return tx.quote.findUnique({ where: { id } });
    });
  }

  // Vendors only quote on requests Amana sent them, and only while they are approved
  private async findOpenInvitation(requestId: string, userId: string) {
    const rfq = await this.prisma.rFQ.findFirst({
      where: { requestId, vendor: { userId } },
      select: { id: true, vendor: { select: { status: true } }, request: { select: { status: true } } },
    });
    if (!rfq) throw new ForbiddenException('Amana has not invited you to quote on this request');
    if (rfq.vendor.status !== VendorStatus.APPROVED) {
      throw new ForbiddenException('Your vendor account must be approved before you can quote');
    }
    if (!isOpenForQuotes(rfq.request.status)) throw new BadRequestException('This request no longer takes quotes');
    return rfq;
  }

  private async markResponded(client: { rFQ: Pick<Prisma.TransactionClient['rFQ'], 'updateMany'> }, rfqId: string) {
    // The first reply decides whether the vendor met the deadline
    await client.rFQ.updateMany({ where: { id: rfqId, respondedAt: null }, data: { respondedAt: new Date() } });
  }

  // Conditional update, so that a quote approved at the same moment cannot be overwritten
  private async updateOpenQuote(
    tx: Pick<Prisma.TransactionClient, 'quote'>,
    id: string,
    data: Prisma.QuoteUpdateManyMutationInput,
    condition: Prisma.QuoteWhereInput = {},
  ) {
    const updated = await tx.quote.updateMany({
      where: { id, status: { in: [...OPEN_QUOTE_STATUSES] }, ...condition },
      data,
    });
    if (updated.count === 0) throw new BadRequestException('This quote is final and can no longer be changed');
  }
}