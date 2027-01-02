import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../db/prisma.service';
import { ProcurementCategory } from '@prisma/client';
import type { CreateBundleDto, UpdateBundleDto } from './dto/bundle.dto';
import type { Prisma } from '@prisma/client';

type BundleRecord = Prisma.BundleGetPayload<Record<string, never>>;

@Injectable()
export class BundlesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateBundleDto): Promise<BundleRecord> {
    return this.prisma.bundle.create({
      data: {
        name: dto.name,
        category: dto.category,
        tier: dto.tier,
        description: dto.description,
        components: dto.components as unknown as Prisma.InputJsonValue,
        priceMinNgn: dto.priceMinNgn,
        priceMaxNgn: dto.priceMaxNgn,
      },
    });
  }

  async findAll(category?: string, tier?: string, isActive = true): Promise<BundleRecord[]> {
    return this.prisma.bundle.findMany({
      where: {
        isActive,
        ...(category && { category: category as ProcurementCategory }),
        ...(tier && { tier }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string): Promise<BundleRecord> {
    const bundle = await this.prisma.bundle.findUnique({ where: { id } });
    if (!bundle) throw new NotFoundException('Bundle not found');
    return bundle;
  }

  async update(id: string, dto: UpdateBundleDto): Promise<BundleRecord> {
    return this.prisma.bundle.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.tier !== undefined && { tier: dto.tier }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.components !== undefined && { components: dto.components as unknown as Prisma.InputJsonValue }),
        ...(dto.priceMinNgn !== undefined && { priceMinNgn: dto.priceMinNgn }),
        ...(dto.priceMaxNgn !== undefined && { priceMaxNgn: dto.priceMaxNgn }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(id: string): Promise<BundleRecord> {
    return this.prisma.bundle.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async getBundlesForCategory(category: string): Promise<BundleRecord[]> {
    return this.prisma.bundle.findMany({
      where: { category: category as ProcurementCategory, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
