import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../db/prisma.service';

export interface CreateFundingPoolDto {
  name: string;
  description?: string;
  totalAmount: number;
  minInvestment: number;
  maxInvestment: number;
  expectedReturnRate: number; // Stored as a percentage (e.g., 15 for 15%)
  durationMonths: number;
}

export interface FundingPool {
  id: string;
  name: string;
  description: string;
  totalAmount: number;
  fundedAmount: number;
  minInvestment: number;
  maxInvestment: number;
  expectedReturnRate: number;
  durationMonths: number;
  status: string; // Should be PoolStatus enum but assuming string for flexibility
  createdAt: Date;
}

export interface CreateInvestmentDto {
  poolId: string;
  amount: number;
}

@Injectable()
export class UnityFundService {
  private readonly logger = new Logger(UnityFundService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createPool(adminId: string, data: CreateFundingPoolDto) {
    if (data.minInvestment > data.maxInvestment) {
      throw new BadRequestException('Minimum investment cannot exceed maximum investment');
    }

    const pool = await this.prisma.fundingPool.create({
      data: {
        name: data.name,
        description: data.description || '', // Provide a default value if undefined
        totalAmount: data.totalAmount,
        fundedAmount: 0,
        minInvestment: data.minInvestment,
        maxInvestment: data.maxInvestment,
        expectedReturnRate: data.expectedReturnRate,
        durationMonths: data.durationMonths,
        status: 'ACTIVE', // Changed from 'OPEN' to 'ACTIVE' which is a valid PoolStatus enum value
      }
    });

    // E31: Audit logging for capital layer creation
    await this.prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CREATE_FUNDING_POOL',
        resource: 'FUNDING_POOL',
        resourceId: pool.id,
        metadata: {
          poolName: data.name,
          totalAmount: data.totalAmount,
          expectedReturnRate: data.expectedReturnRate,
          durationMonths: data.durationMonths,
        },
      }
    });

    return pool;
  }

  async getPoolById(id: string): Promise<FundingPool> {
    const pool = await this.prisma.fundingPool.findUnique({
      where: { id },
      include: {
        investments: {
          where: { status: 'ACTIVE' },
        },
      },
    });

    if (!pool) {
      throw new NotFoundException(`Funding pool with id ${id} not found`);
    }

    if (pool.status !== 'ACTIVE') {
      throw new BadRequestException(`Cannot invest in pool with status ${pool.status}, only ACTIVE pools`);
    }

    return pool;
  }

  async getActivePools(): Promise<FundingPool[]> {
    return this.prisma.fundingPool.findMany({
      where: { 
        status: 'ACTIVE', // Changed from 'OPEN' to 'ACTIVE' which is a valid PoolStatus enum value
      },
      include: {
        investments: {
          where: { status: 'ACTIVE' },
        },
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async invest(userId: string, data: CreateInvestmentDto) {
    // Use transaction to ensure thread-safe capacity checks
    return this.prisma.$transaction(async (tx) => {
      const pool = await tx.fundingPool.findUnique({
        where: { id: data.poolId },
        include: {
          investments: {
            where: { status: 'ACTIVE' },
          },
        },
      });

      if (!pool) {
        throw new NotFoundException('Funding pool not found');
      }

      if (pool.status !== 'ACTIVE') {
        throw new BadRequestException('Funding pool is no longer open for investments');
      }

      if (data.amount < pool.minInvestment || data.amount > pool.maxInvestment) {
        throw new BadRequestException(`Investment must be between ${pool.minInvestment} and ${pool.maxInvestment}`);
      }

      const remainingCapacity = pool.totalAmount - pool.fundedAmount;
      if (data.amount > remainingCapacity) {
        throw new BadRequestException(`Amount exceeds remaining pool capacity of ${remainingCapacity}`);
      }

      // Calculate expected returns and maturation date
      const expectedPayout = data.amount * (1 + (pool.expectedReturnRate / 100));
      const payoutDate = new Date();
      payoutDate.setMonth(payoutDate.getMonth() + pool.durationMonths);

      const investment = await tx.investment.create({
        data: {
          userId,
          poolId: data.poolId,
          amount: data.amount,
          status: 'ACTIVE', // Changed from 'PENDING_FUNDS' to 'ACTIVE' which is a valid InvestmentStatus enum value
          payoutAmount: expectedPayout,
          payoutDate,
        },
        include: {
          pool: true,
        },
      });

      // Update the pool's funded amount
      await tx.fundingPool.update({
        where: { id: data.poolId },
        data: { 
          fundedAmount: { increment: data.amount },
        }
      });

      // E31: Strict Audit tracking of financial intent
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'INVESTMENT_MADE',
          resource: 'INVESTMENT',
          resourceId: investment.id,
          metadata: {
            poolId: data.poolId,
            amount: data.amount,
            userId,
          },
        },
      });

      return investment;
    });
  }

  async processPayouts() {
    const investments = await this.prisma.investment.findMany({
      where: {
        status: 'ACTIVE',
        payoutDate: null, // Only process investments that haven't been paid out yet
        pool: {
          status: 'ACTIVE',
        },
      },
      include: {
        pool: true,
        user: true,
      },
    });

    const results = [];
    for (const investment of investments) {
      // Calculate payout amount based on the investment and pool performance
      const payoutAmount = investment.amount + (investment.amount * investment.pool.expectedReturnRate / 100);
      
      // Update the investment record with payout details
      const updatedInvestment = await this.prisma.investment.update({
        where: { id: investment.id },
        data: {
          status: 'COMPLETED',
          payoutAmount,
          payoutDate: new Date(),
        },
        include: {
          pool: true,
          user: true,
        },
      });

      // Update the funding pool's funded amount
      await this.prisma.fundingPool.update({
        where: { id: investment.poolId },
        data: {
          fundedAmount: { decrement: investment.amount },
        },
      });

      results.push(updatedInvestment);
    }

    return results;
  }
}