import { randomUUID } from 'node:crypto';

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MAX_FILES_PER_RECORD, UPLOAD_TYPES_TEXT } from '@amana/core';
import { Prisma, RequestStatus, UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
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

  async createLink(id: string, user: AuthUser) {
    const file = await this.prisma.attachment.findFirst({ where: { id, OR: this.visibleTo(user) }, omit: { fileUrl: false } });
    if (!file) throw new NotFoundException('File not found');
    return { url: await this.storage.createLink(file.fileUrl, file.fileName) };
  }

  async shareWithVendors(id: string, shared: boolean) {
    const { count } = await this.prisma.attachment.updateMany({
      where: { id, request: SUBMITTED_REQUESTS },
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
    if (role === UserRole.BUYER) return [{ request: { buyerId: id } }, { order: { buyerId: id } }];
    if (role === UserRole.VENDOR) return [{ sharedWithVendors: true, request: { rfqs: { some: { vendor: { userId: id } } } } }];
    return [{ request: SUBMITTED_REQUESTS }, { orderId: { not: null } }];
  }

  private async add(owner: { requestId: string } | { orderId: string }, uploadedBy: string, file?: UploadedContent) {
    if (!file) throw new BadRequestException('Please choose a file');
    // Browsers send names as UTF-8, but multer reads them as latin1
    const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const type = findFileType(fileName, file.buffer);
    if (!type) throw new BadRequestException(`This file cannot be used. Please add a ${UPLOAD_TYPES_TEXT}.`);
    if (fileName.length > MAX_NAME_LENGTH) throw new BadRequestException(`The file name must be at most ${MAX_NAME_LENGTH} characters`);
    if ((await this.prisma.attachment.count({ where: owner })) >= MAX_FILES_PER_RECORD) {
      throw new BadRequestException(`You can add at most ${MAX_FILES_PER_RECORD} files`);
    }

    const key = `${'requestId' in owner ? `requests/${owner.requestId}` : `orders/${owner.orderId}`}/${randomUUID()}.${type.extension}`;
    await this.storage.save(key, file.buffer, type.contentType);
    return this.prisma.attachment.create({
      data: { ...owner, fileUrl: key, fileType: type.contentType, fileName, sizeBytes: file.size, uploadedBy },
    });
  }
}
