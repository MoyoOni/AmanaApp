import { BadRequestException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { OPEN_QUOTE_STATUSES } from '@amana/core';
import { PrismaService } from '../../db/prisma.service';
import { Prisma, QuoteStatus } from '@prisma/client';

// The largest amount the database column can hold
const MAX_AMOUNT_NGN = 2_147_483_647;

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
  constructor(private readonly prisma: PrismaService) {}

  async createForVendor(userId: string, data: {
    requestId: string;
    validUntil: Date;
    deliveryWindowStart?: Date;
    deliveryWindowEnd?: Date;
    paymentTerms?: string;
    lineItems: LineItemInput[];
    buyerNotes?: string;
  }) {
    const { lineItems, totalAmount } = priceLineItems(data.lineItems);

    const vendor = await this.prisma.vendor.findUnique({ where: { userId }, select: { id: true } });
    if (!vendor) throw new ForbiddenException('No vendor profile is linked to your account');

    // Verify that the request exists and is in the right status
    const request = await this.prisma.request.findUnique({
      where: { id: data.requestId },
    });
    
    if (!request) {
      throw new NotFoundException(`Request with id ${data.requestId} not found`);
    }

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
        status: QuoteStatus.SENT, // Automatically set to SENT when created by vendor
        lineItems: {
          create: lineItems,
        },
      },
      include: {
        lineItems: true,
      },
    });

    // Update the request status to QUOTED if it was SOURCING
    if (request.status === 'SOURCING') {
      await this.prisma.request.update({
        where: { id: request.id },
        data: { status: 'QUOTED' },
      });
    }

    return quote;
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
            attachments: true,
          },
        },
        lineItems: true,
      },
    });

    if (!quote) {
      throw new NotFoundException(`Quote with id ${id} not found for vendor`);
    }

    return quote;
  }

  async update(id: string, userId: string, data: {
    validUntil?: Date;
    deliveryWindowStart?: Date;
    deliveryWindowEnd?: Date;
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
    if (data.validUntil !== undefined) updateData.validUntil = data.validUntil;
    if (data.deliveryWindowStart !== undefined) updateData.deliveryWindowStart = data.deliveryWindowStart;
    if (data.deliveryWindowEnd !== undefined) updateData.deliveryWindowEnd = data.deliveryWindowEnd;
    if (data.paymentTerms !== undefined) updateData.paymentTerms = data.paymentTerms;
    if (data.buyerNotes !== undefined) updateData.buyerNotes = data.buyerNotes;

    // Update the quote
    const updatedQuote = await this.prisma.$transaction(async (tx) => {
      // First update the quote
      await this.updateOpenQuote(tx, id, updateData);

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

    return this.setStatus(id, QuoteStatus.SENT);
  }

  async cancel(id: string, userId: string) {
    // Verify the quote belongs to the vendor
    const quote = await this.prisma.quote.findFirst({
      where: { id, vendor: { userId } },
    });

    if (!quote) {
      throw new ForbiddenException('Cannot cancel quote that does not belong to you');
    }

    return this.setStatus(id, QuoteStatus.CANCELLED);
  }

  private setStatus(id: string, status: QuoteStatus) {
    return this.prisma.$transaction(async (tx) => {
      await this.updateOpenQuote(tx, id, { status });
      return tx.quote.findUnique({ where: { id } });
    });
  }

  // Conditional update, so that a quote approved at the same moment cannot be overwritten
  private async updateOpenQuote(
    tx: Pick<Prisma.TransactionClient, 'quote'>,
    id: string,
    data: Prisma.QuoteUpdateManyMutationInput,
  ) {
    const updated = await tx.quote.updateMany({
      where: { id, status: { in: [...OPEN_QUOTE_STATUSES] } },
      data,
    });
    if (updated.count === 0) throw new BadRequestException('This quote is final and can no longer be changed');
  }
}