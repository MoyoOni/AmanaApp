import { Injectable, NotFoundException } from '@nestjs/common';
import { RequestStatus, RequestUrgency } from '@prisma/client';

import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { BLOCKED_VENDOR_STATUSES } from '../auth/account-access';
import type { CreateRequestDto } from './dto/create-request.dto';

@Injectable()
export class RequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(buyerId: string, dto: CreateRequestDto) {
    return this.prisma.request.create({
      data: {
        buyerId,
        category: dto.category,
        subCategory: dto.subCategory,
        description: dto.description,
        deliveryCity: dto.deliveryCity,
        deliveryLga: dto.deliveryLga,
        deliveryAddress: dto.deliveryAddress,
        urgency: dto.urgency ?? RequestUrgency.FLEXIBLE,
        budgetMin: dto.budgetMin,
        budgetMax: dto.budgetMax,
        status: RequestStatus.SUBMITTED,
      },
    });
  }

  async findAll(buyerId: string) {
    return this.prisma.request.findMany({
      where: { buyerId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { quotes: true } } },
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
              { status: 'SENT', NOT: { vendor: { status: { in: BLOCKED_VENDOR_STATUSES } } } },
            ],
          },
          // Staff notes are for staff only
          omit: { adminNotes: true },
          include: { lineItems: true, vendor: BUYER_VENDOR_VIEW },
          orderBy: { isRecommended: 'desc' },
        },
        attachments: true,
      },
    });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }
}
