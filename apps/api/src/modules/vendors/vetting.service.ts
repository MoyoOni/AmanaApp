import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OPEN_VENDOR_STATUSES, VENDOR_DOCUMENT_KINDS, VENDOR_DOCUMENTS } from '@amana/core';
import { Prisma, VendorCheckKind, VendorStatus } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

export const missingDocuments = (documents: { label: string }[]): string[] =>
  VENDOR_DOCUMENT_KINDS.filter((kind) => VENDOR_DOCUMENTS[kind].isRequired && !documents.some(({ label }) => label === kind)).map(
    (kind) => VENDOR_DOCUMENTS[kind].name,
  );

@Injectable()
export class VettingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async findOne(id: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        documents: { orderBy: { uploadedAt: 'asc' } },
        checks: { select: { kind: true, checkedAt: true, checkedBy: { select: { name: true } } } },
      },
    });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor;
  }

  async saveChecks(id: string, checks: VendorCheckKind[], checkedById: string) {
    await this.prisma.$transaction(async (tx) => {
      const vendors = await tx.vendor.count({ where: { id } });
      if (vendors === 0) throw new NotFoundException('Vendor not found');
      await tx.vendorCheck.deleteMany({ where: { vendorId: id, kind: { notIn: checks } } });
      // Those already confirmed keep the person and date
      await tx.vendorCheck.createMany({ data: checks.map((kind) => ({ vendorId: id, kind, checkedById })), skipDuplicates: true });
    });
    return this.findOne(id);
  }

  async requestInfo(id: string, note: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.vendor.updateMany({
        where: { id, status: { in: [...OPEN_VENDOR_STATUSES] } },
        data: { vettingNote: note, status: VendorStatus.UNDER_REVIEW },
      });
      if (count === 0) throw new BadRequestException('Only an application without a decision can be sent back');
      await this.notifications.tellVendor(tx, id, 'VENDOR_INFO_NEEDED', '/apply');
    });
    return this.findOne(id);
  }

  async assertReadyForApproval(tx: Pick<Prisma.TransactionClient, 'vendorDocument' | 'vendorCheck'>, vendorId: string) {
    const [documents, checks] = await Promise.all([
      tx.vendorDocument.findMany({ where: { vendorId }, select: { label: true } }),
      tx.vendorCheck.count({ where: { vendorId } }),
    ]);
    const missing = missingDocuments(documents);
    if (missing.length > 0) throw new BadRequestException(`This vendor cannot be approved yet. Missing: ${missing.join(', ')}`);
    if (checks < Object.keys(VendorCheckKind).length) {
      throw new BadRequestException('This vendor cannot be approved yet. Finish the checks on the vendor’s page first.');
    }
  }
}
