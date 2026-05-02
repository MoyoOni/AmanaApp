import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsService } from './integrations.service';
import { PrismaService } from '../../db/prisma.service';
import { HttpService } from '@nestjs/axios';
import * as crypto from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { of } from 'rxjs';
import { Payment, AuditLog } from '@prisma/client';

describe('IntegrationsService', () => {
  let service: IntegrationsService;
  let prisma: PrismaService;
  let httpService: HttpService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsService,
        {
          provide: PrismaService,
          useValue: {
            payment: {
              findFirst: jest.fn(),
            },
            auditLog: {
              create: jest.fn(),
            },
          },
        },
        {
          provide: HttpService,
          useValue: {
            request: jest.fn().mockReturnValue(of({ data: { success: true } })),
          },
        },
      ],
    }).compile();

    service = module.get<IntegrationsService>(IntegrationsService);
    prisma = module.get<PrismaService>(PrismaService);
    httpService = module.get<HttpService>(HttpService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateWebhookSignature', () => {
    it('should return true for a valid signature (E19)', () => {
      const payload = JSON.stringify({ event: 'charge.success' });
      const secret = 'test-secret';
      const validSignature = crypto.createHmac('sha512', secret).update(payload).digest('hex');
      
      expect(service.validateWebhookSignature(payload, validSignature, secret)).toBe(true);
    });

    it('should return false for an invalid signature', () => {
      const payload = JSON.stringify({ event: 'charge.success' });
      const secret = 'test-secret';
      
      expect(service.validateWebhookSignature(payload, 'invalid-sig', secret)).toBe(false);
    });
  });

  describe('processIncomingWebhook', () => {
    it('should block duplicate events via idempotency check (E20)', async () => {
      // Simulate finding a payment that is already processed (not PENDING)
      jest.spyOn(prisma.payment, 'findFirst').mockResolvedValue({ id: 'pay-1', status: 'PAID' } as Payment);
      
      const result = await service.processIncomingWebhook('paystack', {
        event: 'charge.success',
        data: { reference: 'ref-123' },
      });

      // Should return ignored to signify to the webhook provider that we successfully received it 
      // but threw out the duplicate to prevent double-funding.
      expect(result).toEqual({ status: 'ignored', reason: 'already_processed' });
      expect(prisma.payment.findFirst).toHaveBeenCalledWith({ where: { idempotencyKey: 'ref-123' } });
    });
  });

  describe('processRefund', () => {
    it('should process paystack refund and log audit (F4, E31)', async () => {
      jest.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-1' } as AuditLog);
      
      const result = await service.processRefund('admin-1', 'paystack', 'trans-123', 5000, 'Customer requested');
      
      expect(result).toEqual({ success: true });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ action: 'REFUND_INITIATED' })
      }));
    });
  });
});