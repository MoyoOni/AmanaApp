import { randomUUID } from 'node:crypto';

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MAX_FILES_PER_RECORD, OPEN_DISPUTE_STATUSES, UPLOAD_TYPES_TEXT } from '@amana/core';
import { Prisma, RequestStatus, UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { disputesOf } from '../disputes/disputes-of';
import { SUBMITTED_REQUESTS } from '../requests/submitted-requests';

import { findFileType } from './file-type';
import { StorageService } from './storage.service';

export interface UploadedContent {
  originalname: string;
  buffer: Buffer;
  size: number;
}

const MAX_NAME_LENGTH = 200;

// The same as for changing the request itself
const EDITABLE: RequestStatus[] = [RequestStatus.DRAFT, RequestStatus.SUBMITTED];
const TOO_LATE = 'Files can no longer be changed, because Amana has started to review this request';

@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async addToRequest(requestId: string, buyerId: string, file?: UploadedContent) {
    const request = await this.prisma.request.findFirst({ where: { id: requestId, buyerId }, select: { status: true } });
    if (!request) throw new NotFoundException('Request not found');
    if (!EDITABLE.includes(request.status)) throw new BadRequestException(TOO_LATE);
    return this.add({ requestId }, buyerId, file);
  }

  async addToOrder(orderId: string, user: AuthUser, file?: UploadedContent) {
    const orders = await this.prisma.order.count({
      where: { id: orderId, ...(user.role === UserRole.BUYER && { buyerId: user.id }) },
    });
    if (orders === 0) throw new NotFoundException('Order not found');
    return this.add({ orderId }, user.id, file);
  }

  async addToDispute(disputeId: string, user: AuthUser, file?: UploadedContent) {
    const dispute = await this.prisma.dispute.findFirst({ where: { id: disputeId, ...disputesOf(user) }, select: { status: true } });
    if (!dispute) throw new NotFoundException('Dispute not found');
    if (!OPEN_DISPUTE_STATUSES.some((open) => open === dispute.status)) throw new BadRequestException('This dispute is already settled');
    return this.add({ disputeId }, user.id, file);
  }

  async createLink(id: string, user: AuthUser) {
    const file = await this.prisma.attachment.findFirst({ where: { id, OR: this.visibleTo(user) }, omit: { fileUrl: false } });
    if (!file) throw new NotFoundException('File not found');
    return { url: await this.storage.createLink(file.fileUrl, file.fileName) };
  }

  async shareWithVendors(id: string, shared: boolean) {
    const { count } = await this.prisma.attachment.updateMany({
      where: { id, OR: [{ request: SUBMITTED_REQUESTS }, { disputeId: { not: null } }] },
      data: { sharedWithVendors: shared },
    });
    if (count === 0) throw new NotFoundException('File not found');
    return { id, sharedWithVendors: shared };
  }

  // Order documents are kept as a record, so only files on an open request can be removed
  async removeFromRequest(id: string, buyerId: string): Promise<void> {
    const file = await this.prisma.attachment.findFirst({
      where: { id, request: { buyerId } },
      omit: { fileUrl: false },
      include: { request: { select: { status: true } } },
    });
    if (!file?.request) throw new NotFoundException('File not found');
    if (!EDITABLE.includes(file.request.status)) throw new BadRequestException(TOO_LATE);
    await this.storage.remove(file.fileUrl);
    await this.prisma.attachment.delete({ where: { id } });
  }

  private visibleTo({ id, role }: AuthUser): Prisma.AttachmentWhereInput[] {
    if (role === UserRole.BUYER) return [{ request: { buyerId: id } }, { order: { buyerId: id } }, { disputeId: { not: null }, uploadedBy: id }];
    if (role === UserRole.VENDOR) {
      return [
        { sharedWithVendors: true, request: { rfqs: { some: { vendor: { userId: id } } } } },
        { sharedWithVendors: true, dispute: { order: { quote: { vendor: { userId: id } } } } },
        { disputeId: { not: null }, uploadedBy: id },
      ];
    }
    return [{ request: SUBMITTED_REQUESTS }, { orderId: { not: null } }, { disputeId: { not: null } }];
  }

  private async add(owner: { requestId: string } | { orderId: string } | { disputeId: string }, uploadedBy: string, file?: UploadedContent) {
    if (!file) throw new BadRequestException('Please choose a file');
    // Browsers send names as UTF-8, but multer reads them as latin1
    const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const type = findFileType(fileName, file.buffer);
    if (!type) throw new BadRequestException(`This file cannot be used. Please add a ${UPLOAD_TYPES_TEXT}.`);
    if (fileName.length > MAX_NAME_LENGTH) throw new BadRequestException(`The file name must be at most ${MAX_NAME_LENGTH} characters`);
    // In a dispute, one side must not be able to use up the other side’s room
    const counted = 'disputeId' in owner ? { ...owner, uploadedBy } : owner;
    if ((await this.prisma.attachment.count({ where: counted })) >= MAX_FILES_PER_RECORD) {
      throw new BadRequestException(`You can add at most ${MAX_FILES_PER_RECORD} files`);
    }

    const folder =
      'requestId' in owner ? `requests/${owner.requestId}` : 'orderId' in owner ? `orders/${owner.orderId}` : `disputes/${owner.disputeId}`;
    const key = `${folder}/${randomUUID()}.${type.extension}`;
    await this.storage.save(key, file.buffer, type.contentType);
    return this.prisma.attachment.create({
      data: { ...owner, fileUrl: key, fileType: type.contentType, fileName, sizeBytes: file.size, uploadedBy },
    });
  }
}
