import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsService } from './integrations.service';
import { PrismaService } from '../../db/prisma.service';
import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { AuditLog } from '@prisma/client';

describe('IntegrationsService', () => {
  let service: IntegrationsService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsService,
        {
          provide: PrismaService,
          useValue: {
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
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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