import { randomUUID } from 'node:crypto';

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DELIVERY_PROOF_TYPES, MAX_FILES_PER_RECORD, OPEN_VENDOR_STATUSES, VENDOR_DOCUMENTS, type VendorDocumentKind } from '@amana/core';
import { Prisma, UserRole, type VendorStatus } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { findFileType } from '../files/file-type';
import type { UploadedContent } from '../files/files.service';
import { StorageService } from '../files/storage.service';
import { NotificationsService } from '../notifications/notifications.service';

import type { VendorApplicationDto } from './dto/application.dto';
import { missingDocuments } from './vetting.service';

const isOpen = (status: VendorStatus) => OPEN_VENDOR_STATUSES.some((open) => open === status);
const DECIDED = 'Amana has already decided on this application. Please write to us to change it.';
const MAX_NAME_LENGTH = 200;

const DOCUMENT_FIELDS = { id: true, label: true, fileName: true, sizeBytes: true, uploadedAt: true } satisfies Prisma.VendorDocumentSelect;

@Injectable()
export class ApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  async getOwn(userId: string) {
    const application = await this.prisma.vendor.findUnique({
      where: { userId },
      select: {
        id: true, legalName: true, cacNumber: true, tin: true, contactName: true, contactEmail: true, contactPhone: true,
        categories: true, regions: true, references: true, status: true, submittedAt: true, vettingNote: true,
        documents: { select: DOCUMENT_FIELDS, orderBy: { uploadedAt: 'asc' } },
      },
    });
    return { application };
  }

  async save(userId: string, { phone: contactPhone, ...dto }: VendorApplicationDto) {
    const details = { ...dto, contactPhone };
    const existing = await this.prisma.vendor.findUnique({ where: { userId }, select: { id: true, status: true } });
    if (existing && !isOpen(existing.status)) throw new BadRequestException(DECIDED);
    try {
      await this.prisma.$transaction(async (tx) => {
        if (!existing) {
          await tx.vendor.create({ data: { ...details, userId } });
          return;
        }
        const { count } = await tx.vendor.updateMany({ where: { id: existing.id, status: { in: [...OPEN_VENDOR_STATUSES] } }, data: details });
        if (count === 0) throw new BadRequestException(DECIDED);
        // What staff confirmed was about the old details
        await tx.vendorCheck.deleteMany({ where: { vendorId: existing.id } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A business with this CAC number has already applied. Please write to Amana.');
      }
      throw error;
    }
    return this.getOwn(userId);
  }

  async submit(userId: string) {
    const vendor = await this.findOwn(userId);
    if (!isOpen(vendor.status)) throw new BadRequestException(DECIDED);
    const missing = missingDocuments(vendor.documents);
    if (missing.length > 0) throw new BadRequestException(`Please add first: ${missing.join(', ')}`);
    await this.prisma.$transaction(async (tx) => {
      await tx.vendor.update({ where: { id: vendor.id }, data: { submittedAt: new Date(), vettingNote: null } });
      await this.notifications.tellStaffAboutVendor(tx, vendor.id, vendor.legalName);
    });
    return this.getOwn(userId);
  }

  // Also after approval, because licences and insurance are renewed
  async addDocument(userId: string, kind: VendorDocumentKind, file?: UploadedContent) {
    const vendor = await this.findOwn(userId);
    if (!file) throw new BadRequestException('Please choose a file');
    // Browsers send names as UTF-8, but multer reads them as latin1
    const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const type = findFileType(fileName, file.buffer);
    if (!type || !DELIVERY_PROOF_TYPES.includes(type.contentType)) throw new BadRequestException('Please add a PDF, JPG or PNG file');
    if (fileName.length > MAX_NAME_LENGTH) throw new BadRequestException(`The file name must be at most ${MAX_NAME_LENGTH} characters`);
    if (vendor.documents.length >= MAX_FILES_PER_RECORD) throw new BadRequestException(`You can add at most ${MAX_FILES_PER_RECORD} files`);

    const key = `vendors/${vendor.id}/${randomUUID()}.${type.extension}`;
    await this.storage.save(key, file.buffer, type.contentType);
    return this.prisma.vendorDocument.create({
      data: { vendorId: vendor.id, label: kind, fileUrl: key, fileType: type.contentType, fileName, sizeBytes: file.size },
      select: DOCUMENT_FIELDS,
    });
  }

  // After the decision the documents are kept, as a record of what it was based on
  async removeDocument(userId: string, id: string): Promise<void> {
    const document = await this.prisma.vendorDocument.findFirst({
      where: { id, vendor: { userId } },
      omit: { fileUrl: false },
      include: { vendor: { select: { status: true } } },
    });
    if (!document) throw new NotFoundException('Document not found');
    if (!isOpen(document.vendor.status)) throw new BadRequestException(DECIDED);
    await this.storage.remove(document.fileUrl);
    await this.prisma.$transaction(async (tx) => {
      await tx.vendorDocument.delete({ where: { id } });
      // Staff may have checked this very document
      await tx.vendorCheck.deleteMany({ where: { vendorId: document.vendorId } });
    });
  }

  async createLink(id: string, user: AuthUser) {
    const isStaff = user.role === UserRole.ADMIN || user.role === UserRole.FINANCE;
    const document = await this.prisma.vendorDocument.findFirst({
      where: { id, ...(!isStaff && { vendor: { userId: user.id } }) },
      omit: { fileUrl: false },
    });
    if (!document) throw new NotFoundException('Document not found');
    return { url: await this.storage.createLink(document.fileUrl, document.fileName || VENDOR_DOCUMENTS.OTHER.name) };
  }

  private async findOwn(userId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { userId },
      select: { id: true, legalName: true, status: true, documents: { select: { label: true } } },
    });
    if (!vendor) throw new NotFoundException('Save your business details first');
    return vendor;
  }
}
