import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../db/prisma.service';
import { Prisma, QuoteStatus } from '@prisma/client';

@Injectable()
export class QuotesService {
  constructor(private readonly prisma: PrismaService) {}

  async createForVendor(userId: string, data: {
    requestId: string;
    totalAmount: number;
    validUntil: Date;
    deliveryWindowStart?: Date;
    deliveryWindowEnd?: Date;
    paymentTerms?: string;
    lineItems: {
      description: string;
      quantity: number;
      unit: string;
      unitPrice: number;
      notes?: string;
    }[];
    buyerNotes?: string;
  }) {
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
        totalAmount: data.totalAmount,
        validUntil: data.validUntil,
        deliveryWindowStart: data.deliveryWindowStart,
        deliveryWindowEnd: data.deliveryWindowEnd,
        paymentTerms: data.paymentTerms,
        buyerNotes: data.buyerNotes,
        status: QuoteStatus.SENT, // Automatically set to SENT when created by vendor
        lineItems: {
          create: data.lineItems.map(item => ({
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            totalPrice: item.quantity * item.unitPrice,
            notes: item.notes,
          })),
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
    totalAmount?: number;
    validUntil?: Date;
    deliveryWindowStart?: Date;
    deliveryWindowEnd?: Date;
    paymentTerms?: string;
    lineItems?: {
      id?: string;
      description: string;
      quantity: number;
      unit: string;
      unitPrice: number;
      notes?: string;
    }[];
    buyerNotes?: string;
  }) {
    // Check if the quote belongs to the vendor
    const existingQuote = await this.prisma.quote.findFirst({
      where: { id, vendor: { userId } },
    });

    if (!existingQuote) {
      throw new ForbiddenException('Cannot update quote that does not belong to you');
    }

    // Prepare update data
    const updateData: Prisma.QuoteUpdateInput = {};
    
    if (data.totalAmount !== undefined) updateData.totalAmount = data.totalAmount;
    if (data.validUntil !== undefined) updateData.validUntil = data.validUntil;
    if (data.deliveryWindowStart !== undefined) updateData.deliveryWindowStart = data.deliveryWindowStart;
    if (data.deliveryWindowEnd !== undefined) updateData.deliveryWindowEnd = data.deliveryWindowEnd;
    if (data.paymentTerms !== undefined) updateData.paymentTerms = data.paymentTerms;
    if (data.buyerNotes !== undefined) updateData.buyerNotes = data.buyerNotes;

    // Update the quote
    const updatedQuote = await this.prisma.$transaction(async (tx) => {
      // First update the quote
      await tx.quote.update({
        where: { id },
        data: updateData,
      });

      // Then handle line items if provided
      if (data.lineItems !== undefined) {
        // Delete existing line items
        await tx.quoteLineItem.deleteMany({
          where: { quoteId: id },
        });

        // Create new line items
        await tx.quoteLineItem.createMany({
          data: data.lineItems.map(item => ({
            quoteId: id,
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            totalPrice: item.quantity * item.unitPrice,
            notes: item.notes,
          })),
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

    // Update the status to SENT
    return this.prisma.quote.update({
      where: { id },
      data: { status: QuoteStatus.SENT },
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

    // Only allow cancellation if the quote hasn't been approved
    if (quote.status === QuoteStatus.APPROVED) {
      throw new ForbiddenException('Cannot cancel an approved quote');
    }

    return this.prisma.quote.update({
      where: { id },
      data: { status: QuoteStatus.CANCELLED },
    });
  }
}