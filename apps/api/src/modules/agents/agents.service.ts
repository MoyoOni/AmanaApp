import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../db/prisma.service';
import { Prisma, ProcurementCategory, RequestStatus, RequestUrgency } from '@prisma/client';

export interface OfflineRequestDto {
  buyerId: string;
  category: string;
  subCategory?: string;
  description: string;
  deliveryCity: string;
  deliveryLga: string;
  deliveryAddress: string;
  urgency: string;
  budgetMin?: number;
  budgetMax?: number;
  localId: string; // Used by frontend/mobile app to reconcile success
}

export interface CashCollectionDto {
  orderId: string;
  amount: number;
  currency: string;
  buyerPhone: string;
}

@Injectable()
export class AgentsService {
  constructor(private readonly prisma: PrismaService) {}

  async registerAgent(userId: string, data: { dailyCashLimitNgn?: number }) {
    // Check if user already exists as an agent
    const existingAgent = await this.prisma.agent.findFirst({
      where: { userId },
    });

    if (existingAgent) {
      throw new BadRequestException('User is already registered as an agent');
    }

    return this.prisma.agent.create({
      data: {
        userId,
        dailyCashLimitNgn: data.dailyCashLimitNgn || 100000, // Default 100k NGN capacity
        reconciliationScore: 100, // New agents start with 100% integrity
      },
      include: {
        user: {
          select: { name: true, email: true, phone: true }
        }
      }
    });
  }

  async getProfile(agentId: string) {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      include: {
        user: {
          select: { name: true, email: true, phone: true }
        }
      }
    });

    if (!agent) {
      throw new NotFoundException(`Agent with ID ${agentId} not found`);
    }

    return agent;
  }

  async updateProfile(agentId: string, updateData: Prisma.AgentUpdateInput) {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
    });

    if (!agent) {
      throw new NotFoundException(`Agent with ID ${agentId} not found`);
    }

    return this.prisma.agent.update({
      where: { id: agentId },
      data: updateData,
    });
  }

  async getAgentByUserId(userId: string) {
    return this.prisma.agent.findFirst({
      where: { userId },
      include: {
        user: {
          select: { name: true, email: true, phone: true }
        }
      }
    });
  }

  async syncOfflineRequests(agentUserId: string, requests: OfflineRequestDto[]) {
    const agent = await this.getAgentByUserId(agentUserId);
    if (!agent) {
      throw new BadRequestException('Agent profile not found');
    }

    // Validate and convert enum values for category and urgency
    const validateEnumValues = (reqData: OfflineRequestDto) => {
      if (!Object.values(ProcurementCategory).includes(reqData.category as ProcurementCategory)) {
        throw new BadRequestException(`Invalid category: ${reqData.category}`);
      }
      
      if (!Object.values(RequestUrgency).includes(reqData.urgency as RequestUrgency)) {
        throw new BadRequestException(`Invalid urgency: ${reqData.urgency}`);
      }
      
      return {
        ...reqData,
        category: reqData.category as ProcurementCategory,
        urgency: reqData.urgency as RequestUrgency
      };
    };

    const results = [];
    for (const reqData of requests) {
      // Validate enum values
      const validatedData = validateEnumValues(reqData);

      // Check if request with this localId already exists
      const existingRequest = await this.prisma.request.findFirst({
        where: {
          buyerId: reqData.buyerId,
          description: { contains: `[Agent Local ID: ${reqData.localId}]` },
        },
      });

      if (existingRequest) {
        results.push({
          status: 'SKIPPED',
          localId: reqData.localId,
          message: 'Request already exists',
          request: existingRequest,
        });
        continue;
      }

      // Create the request
      const request = await this.prisma.request.create({
        data: {
          buyerId: reqData.buyerId,
          category: validatedData.category,
          subCategory: validatedData.subCategory,
          description: `${validatedData.description}\n\n[Agent Local ID: ${validatedData.localId}]`,
          deliveryCity: validatedData.deliveryCity,
          deliveryLga: validatedData.deliveryLga,
          deliveryAddress: validatedData.deliveryAddress,
          urgency: validatedData.urgency,
          budgetMin: validatedData.budgetMin,
          budgetMax: validatedData.budgetMax,
          status: RequestStatus.SUBMITTED,
        },
      });

      // E31: Audit log for accountability on agent-created requests
      await this.prisma.auditLog.create({
        data: {
          actorId: agentUserId,
          action: 'REQUEST_CREATED_BY_AGENT',
          resource: 'REQUEST',
          resourceId: request.id,
          metadata: {
            agentId: agent.id,
            buyerId: reqData.buyerId,
            category: validatedData.category,
            urgency: validatedData.urgency,
            localId: reqData.localId,
          },
        },
      });

      results.push({
        status: 'CREATED',
        localId: reqData.localId,
        request,
      });
    }

    return results;
  }

  async recordCashCollection(userId: string, data: CashCollectionDto) {
    const agent = await this.getAgentByUserId(userId);
    if (!agent) {
      throw new BadRequestException('Agent profile not found');
    }

    // Find the order
    const order = await this.prisma.order.findUnique({
      where: { id: data.orderId },
    });

    if (!order) {
      throw new BadRequestException(`Order ${data.orderId} not found`);
    }

    // Create a payment record for the cash collection
    const payment = await this.prisma.payment.create({
      data: {
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency,
        status: 'PAID',
        gateway: 'CASH_COLLECTION',
        gatewayMetadata: {
          collectedByAgentId: agent.id,
          buyerPhone: data.buyerPhone,
          collectedAt: new Date().toISOString(),
        },
        type: 'ESCROW',
      },
    });

    // Update order status to reflect payment
    await this.prisma.order.update({
      where: { id: data.orderId },
      data: { status: 'PAID' },
    });

    return payment;
  }
}