import { Test, TestingModule } from '@nestjs/testing';
import { UnityFundService } from './unityfund.service';
import { PrismaService } from '../../db/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FundingPool, Investment } from '@prisma/client';

describe('UnityFundService', () => {
  let service: UnityFundService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnityFundService,
        {
          provide: PrismaService,
          useValue: {
            fundingPool: {
              create: jest.fn(),
              findUnique: jest.fn(),
              findMany: jest.fn(),
              update: jest.fn(),
            },
            investment: {
              create: jest.fn(),
              findMany: jest.fn(),
              update: jest.fn(),
            },
            auditLog: {
              create: jest.fn(),
            },
            // Mock prisma transaction to immediately execute the callback with our mocked prisma
            $transaction: jest.fn(async (cb) => cb(prisma)),
          },
        },
      ],
    }).compile();

    service = module.get<UnityFundService>(UnityFundService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createPool', () => {
    it('should throw BadRequestException if min investment is greater than max', async () => {
      await expect(
        service.createPool('admin-1', {
          name: 'Diaspora Tech Fund',
          totalAmount: 1000000,
          minInvestment: 50000,
          maxInvestment: 10000, // Invalid: max < min
          expectedReturnRate: 15,
          durationMonths: 12,
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully create a pool and log to audit', async () => {
      jest.spyOn(prisma.fundingPool, 'create').mockResolvedValue({ id: 'pool-123' } as FundingPool);
      
      const result = await service.createPool('admin-1', {
        name: 'Diaspora Tech Fund',
        totalAmount: 1000000,
        minInvestment: 10000,
        maxInvestment: 50000,
        expectedReturnRate: 15,
        durationMonths: 12,
      });

      expect(result.id).toEqual('pool-123');
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });
  });

  describe('invest', () => {
    it('should throw NotFoundException if pool does not exist', async () => {
      jest.spyOn(prisma.fundingPool, 'findUnique').mockResolvedValue(null);
      await expect(service.invest('user-1', { poolId: 'missing', amount: 5000 })).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if pool is not ACTIVE', async () => {
      jest.spyOn(prisma.fundingPool, 'findUnique').mockResolvedValue({ status: 'COMPLETED' } as FundingPool);
      await expect(service.invest('user-1', { poolId: 'pool-1', amount: 5000 })).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if amount is outside min/max limits', async () => {
      jest.spyOn(prisma.fundingPool, 'findUnique').mockResolvedValue({
        status: 'ACTIVE',
        minInvestment: 1000,
        maxInvestment: 10000,
      } as FundingPool);
      
      await expect(service.invest('user-1', { poolId: 'pool-1', amount: 500 })).rejects.toThrow(BadRequestException);
      await expect(service.invest('user-1', { poolId: 'pool-1', amount: 15000 })).rejects.toThrow(BadRequestException);
    });

    it('should process investment successfully when limits and capacity are respected', async () => {
      jest.spyOn(prisma.fundingPool, 'findUnique').mockResolvedValue({
        id: 'pool-1',
        status: 'ACTIVE',
        totalAmount: 100000,
        fundedAmount: 50000,
        minInvestment: 1000,
        maxInvestment: 10000,
        expectedReturnRate: 10
      } as FundingPool);
      jest.spyOn(prisma.investment, 'create').mockResolvedValue({ id: 'inv-1' } as Investment);

      const result = await service.invest('user-1', { poolId: 'pool-1', amount: 5000 });
      expect(result.id).toEqual('inv-1');
      expect(prisma.fundingPool.update).toHaveBeenCalled();
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });
  });
});