import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ProcurementCategory, RequestStatus, RequestUrgency } from '@prisma/client';

import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { BLOCKED_VENDOR_STATUSES } from '../auth/account-access';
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

@Injectable()
export class RequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(buyerId: string, dto: CreateRequestDto) {
    await this.assertBundleOffered(dto.bundleId);
    return this.prisma.request.create({
      data: { ...requestFields(dto), buyerId, bundleId: dto.bundleId, status: RequestStatus.SUBMITTED },
    });
  }

  async createDraft(buyerId: string, dto: SaveDraftDto) {
    await this.assertBundleOffered(dto.bundleId);
    return this.prisma.request.create({
      data: { ...requestFields(dto), buyerId, bundleId: dto.bundleId, status: RequestStatus.DRAFT },
    });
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
    if (submitted.count === 0) {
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
              { status: { in: ['SENT', 'EXPIRED'] }, NOT: { vendor: { status: { in: BLOCKED_VENDOR_STATUSES } } } },
            ],
          },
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
