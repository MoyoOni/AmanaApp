import { Test, TestingModule } from '@nestjs/testing';
import { AgentsService } from './agents.service';
import { PrismaService } from '../../db/prisma.service';
import { BadRequestException } from '@nestjs/common';
import { ProcurementCategory, RequestUrgency, Agent, Request as PrismaRequest } from '@prisma/client';

describe('AgentsService', () => {
  let service: AgentsService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgentsService,
        {
          provide: PrismaService,
          useValue: {
            agent: {
              findFirst: jest.fn(),
              findUnique: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
            },
            request: {
              findFirst: jest.fn(),
              create: jest.fn(),
            },
            auditLog: {
              create: jest.fn(),
            },
            order: {
              findUnique: jest.fn(),
              update: jest.fn(),
            },
            payment: {
              create: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<AgentsService>(AgentsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('registerAgent', () => {
    it('should throw BadRequestException if user is already an agent', async () => {
      jest.spyOn(prisma.agent, 'findFirst').mockResolvedValue({ id: 'agent-123' } as Agent);
      await expect(service.registerAgent('user-1', {})).rejects.toThrow(BadRequestException);
    });

    it('should successfully register a new agent', async () => {
      jest.spyOn(prisma.agent, 'findFirst').mockResolvedValue(null);
      jest.spyOn(prisma.agent, 'create').mockResolvedValue({ id: 'agent-new' } as Agent);
      
      const result = await service.registerAgent('user-new', { dailyCashLimitNgn: 50000 });
      expect(result.id).toEqual('agent-new');
      expect(prisma.agent.create).toHaveBeenCalled();
    });
  });

  describe('syncOfflineRequests', () => {
    const validAgent = { id: 'agent-1', userId: 'user-1' };

    it('should throw an error if agent profile is not found', async () => {
      jest.spyOn(prisma.agent, 'findFirst').mockResolvedValue(null);
      await expect(service.syncOfflineRequests('user-1', [])).rejects.toThrow(BadRequestException);
    });

    it('should skip creating a duplicate offline request and return SKIPPED status', async () => {
      jest.spyOn(prisma.agent, 'findFirst').mockResolvedValue(validAgent as Agent);
      jest.spyOn(prisma.request, 'findFirst').mockResolvedValue({ id: 'req-dup' } as PrismaRequest);
      
      const offlineRequests = [{
        buyerId: 'buyer-1',
        category: ProcurementCategory.CONSTRUCTION,
        description: 'Need cement',
        deliveryCity: 'Lagos',
        deliveryLga: 'Ikeja',
        deliveryAddress: '123 Site Rd',
        urgency: RequestUrgency.FLEXIBLE,
        localId: 'local-xyz'
      }];

      const result = await service.syncOfflineRequests('user-1', offlineRequests);
      expect(result[0]?.status).toBe('SKIPPED');
    });

    it('should submit the request, because the agent sends it for the buyer', async () => {
      jest.spyOn(prisma.agent, 'findFirst').mockResolvedValue(validAgent as Agent);
      jest.spyOn(prisma.request, 'findFirst').mockResolvedValue(null);
      jest.spyOn(prisma.request, 'create').mockResolvedValue({ id: 'req-1' } as PrismaRequest);

      const result = await service.syncOfflineRequests('user-1', [{
        buyerId: 'buyer-1',
        category: ProcurementCategory.CONSTRUCTION,
        description: 'Need cement',
        deliveryCity: 'Lagos',
        deliveryLga: 'Ikeja',
        deliveryAddress: '123 Site Rd',
        urgency: RequestUrgency.FLEXIBLE,
        localId: 'local-xyz'
      }]);

      expect(result[0]?.status).toBe('CREATED');
      expect(prisma.request.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ status: 'SUBMITTED' }),
      });
    });
  });

  describe('recordCashCollection', () => {
    const validAgent = { id: 'agent-1', userId: 'user-1' };

    it('should throw an error if the order is not found', async () => {
      jest.spyOn(prisma.agent, 'findFirst').mockResolvedValue(validAgent as Agent);
      jest.spyOn(prisma.order, 'findUnique').mockResolvedValue(null);

      await expect(
        service.recordCashCollection('user-1', {
          orderId: 'order-missing',
          amount: 50000,
          currency: 'NGN',
          buyerPhone: '0800000000'
        })
      ).rejects.toThrow(BadRequestException);
    });
  });
});