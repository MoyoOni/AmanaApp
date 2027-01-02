import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MAX_FILES_PER_RECORD, MAX_UPLOAD_MB } from '@amana/core';
import { RequestStatus, UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';

import { PrismaService } from '../../db/prisma.service';

import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { StorageService } from './storage.service';

const PDF = Buffer.from('%PDF-1.7 BOQ');

describe('Files', () => {
  const prisma = {
    request: { findFirst: jest.fn() },
    order: { count: jest.fn() },
    dispute: { findFirst: jest.fn() },
    attachment: { count: jest.fn(), create: jest.fn(), delete: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
  };
  const storage = { save: jest.fn(), remove: jest.fn(), createLink: jest.fn() };
  const buyer = { id: 'buyer-1', email: 'buyer@test.ng', role: UserRole.BUYER };
  const staff = { id: 'admin-1', email: 'admin@test.ng', role: UserRole.ADMIN };
  let user = buyer as { id: string; email: string; role: UserRole };
  let app: INestApplication;

  const upload = (path: string, name: string, content: Buffer) =>
    request(app.getHttpServer()).post(`/files/${path}`).attach('file', content, name);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [FilesService, { provide: PrismaService, useValue: prisma }, { provide: StorageService, useValue: storage }],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.user = user;
      next();
    });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    user = buyer;
    prisma.request.findFirst.mockResolvedValue({ status: RequestStatus.DRAFT });
    prisma.order.count.mockResolvedValue(1);
    prisma.attachment.count.mockResolvedValue(0);
    prisma.attachment.create.mockResolvedValue({ id: 'file-1' });
  });

  afterAll(() => app.close());

  it('should store a file on the buyer’s own request and keep its name', async () => {
    await upload('requests/req-1', 'Òjá BOQ.pdf', PDF).expect(201);

    expect(prisma.request.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'req-1', buyerId: 'buyer-1' } }));
    expect(storage.save).toHaveBeenCalledWith(expect.stringMatching(/^requests\/req-1\/[\w-]{36}\.pdf$/), PDF, 'application/pdf');
    expect(prisma.attachment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ requestId: 'req-1', fileName: 'Òjá BOQ.pdf', sizeBytes: PDF.length, uploadedBy: 'buyer-1' }),
    });
  });

  it.each([
    ['a web page named as a PDF', 'boq.pdf', Buffer.from('<script>alert(1)</script>')],
    ['a type that is not allowed', 'page.html', Buffer.from('<p>Hello</p>')],
    ['a program named as a chat export', 'chat.txt', Buffer.from([0x4d, 0x5a, 0x90, 0x00])],
    ['a file without an extension', 'constructor', PDF],
  ])('should refuse %s', async (_case, name, content) => {
    await upload('requests/req-1', name, content).expect(400);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('should refuse a file that is too large', async () => {
    await upload('requests/req-1', 'boq.pdf', Buffer.concat([PDF, Buffer.alloc(MAX_UPLOAD_MB * 1024 * 1024)])).expect(413);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('should refuse a message without a file, and more files than allowed', async () => {
    await request(app.getHttpServer()).post('/files/requests/req-1').expect(400);
    prisma.attachment.count.mockResolvedValue(MAX_FILES_PER_RECORD);
    await upload('requests/req-1', 'boq.pdf', PDF).expect(400);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('should refuse another buyer’s request or order', async () => {
    prisma.request.findFirst.mockResolvedValue(null);
    prisma.order.count.mockResolvedValue(0);

    await upload('requests/req-1', 'boq.pdf', PDF).expect(404);
    await upload('orders/ord-1', 'invoice.pdf', PDF).expect(404);
    expect(prisma.order.count).toHaveBeenCalledWith({ where: { id: 'ord-1', buyerId: 'buyer-1' } });
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('should not change the files once the review has started', async () => {
    prisma.request.findFirst.mockResolvedValue({ status: RequestStatus.UNDER_REVIEW });
    prisma.attachment.findFirst.mockResolvedValue({ fileUrl: 'key', request: { status: RequestStatus.UNDER_REVIEW } });

    await upload('requests/req-1', 'boq.pdf', PDF).expect(400);
    await request(app.getHttpServer()).delete('/files/file-1').expect(400);
    expect(storage.save).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('should let the buyer remove a file from an open request', async () => {
    prisma.attachment.findFirst.mockResolvedValue({ fileUrl: 'key', request: { status: RequestStatus.SUBMITTED } });

    await request(app.getHttpServer()).delete('/files/file-1').expect(200);
    expect(storage.remove).toHaveBeenCalledWith('key');
    expect(prisma.attachment.delete).toHaveBeenCalledWith({ where: { id: 'file-1' } });
  });

  it('should let staff add a document to any order', async () => {
    user = staff;
    await upload('orders/ord-1', 'invoice.pdf', PDF).expect(201);
    expect(prisma.order.count).toHaveBeenCalledWith({ where: { id: 'ord-1' } });
  });

  it('should add evidence to someone’s own open dispute only', async () => {
    prisma.dispute.findFirst.mockResolvedValueOnce({ status: 'OPEN' }).mockResolvedValueOnce({ status: 'RESOLVED' }).mockResolvedValue(null);

    await upload('disputes/dis-1', 'photo.pdf', PDF).expect(201);
    expect(prisma.dispute.findFirst.mock.calls[0][0].where).toEqual({ id: 'dis-1', order: { buyerId: 'buyer-1' } });
    expect(prisma.attachment.count).toHaveBeenCalledWith({ where: { disputeId: 'dis-1', uploadedBy: 'buyer-1' } });
    await upload('disputes/dis-1', 'photo.pdf', PDF).expect(400);
    await upload('disputes/dis-2', 'photo.pdf', PDF).expect(404);
    expect(storage.save).toHaveBeenCalledTimes(1);
  });

  it('should let staff choose whether vendors see a request file', async () => {
    user = staff;
    prisma.attachment.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });

    await request(app.getHttpServer()).put('/files/file-1/sharing').send({ shared: true }).expect(200);
    expect(prisma.attachment.updateMany).toHaveBeenCalledWith({
      where: { id: 'file-1', OR: [{ request: { status: { not: 'DRAFT' } } }, { disputeId: { not: null } }] },
      data: { sharedWithVendors: true },
    });
    await request(app.getHttpServer()).put('/files/order-file/sharing').send({ shared: true }).expect(404);
    await request(app.getHttpServer()).put('/files/file-1/sharing').send({}).expect(400);
  });

  it('should give a vendor a link only to their own files, and to shared ones on their work', async () => {
    user = { id: 'vendor-user', email: 'vendor@test.ng', role: UserRole.VENDOR };
    prisma.attachment.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer()).get('/files/file-1/link').expect(404);
    expect(prisma.attachment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'file-1',
          OR: [
            { sharedWithVendors: true, request: { rfqs: { some: { vendor: { userId: 'vendor-user' } } } } },
            { sharedWithVendors: true, dispute: { order: { quote: { vendor: { userId: 'vendor-user' } } } } },
            { disputeId: { not: null }, uploadedBy: 'vendor-user' },
          ],
        },
      }),
    );
  });

  it('should give buyers a link to their own files only, and staff none from a draft', async () => {
    prisma.attachment.findFirst.mockResolvedValueOnce({ fileUrl: 'key', fileName: 'boq.pdf' }).mockResolvedValue(null);
    storage.createLink.mockResolvedValue('https://files.test/signed');

    await request(app.getHttpServer()).get('/files/file-1/link').expect(200, { url: 'https://files.test/signed' });
    expect(prisma.attachment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'file-1',
          OR: [{ request: { buyerId: 'buyer-1' } }, { order: { buyerId: 'buyer-1' } }, { disputeId: { not: null }, uploadedBy: 'buyer-1' }],
        },
      }),
    );

    user = staff;
    await request(app.getHttpServer()).get('/files/file-1/link').expect(404);
    expect(prisma.attachment.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'file-1', OR: [{ request: { status: { not: 'DRAFT' } } }, { orderId: { not: null } }, { disputeId: { not: null } }] },
      }),
    );
  });
});
