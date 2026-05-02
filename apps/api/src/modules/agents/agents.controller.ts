import { Controller, Post, Get, Body, Param, UseGuards, ForbiddenException, Patch, BadRequestException } from '@nestjs/common';
import { AgentsService, OfflineRequestDto, CashCollectionDto } from './agents.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Controller('agents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Post('register')
  @Roles(UserRole.ADMIN) // Only Admins can register agents according to trust rules
  async registerAgent(
    @Body() data: { userId: string; dailyCashLimitNgn?: number }
  ) {
    return this.agentsService.registerAgent(data.userId, data);
  }

  @Get('profile')
  @Roles(UserRole.AGENT)
  async getMyProfile(@CurrentUser() user: AuthUser) {
    const agent = await this.agentsService.getAgentByUserId(user.id);
    if (!agent) {
      throw new ForbiddenException('Agent profile not found for this user');
    }
    return agent;
  }

  @Patch(':id/limit')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async updateCashLimit(
    @Param('id') id: string,
    @Body('limit') limit: number
  ) {
    return this.agentsService.updateProfile(id, { dailyCashLimitNgn: limit });
  }

  @Post('sync-requests')
  @Roles(UserRole.AGENT)
  async syncRequests(
    @CurrentUser() user: AuthUser,
    @Body('requests') requests: OfflineRequestDto[]
  ) {
    if (!Array.isArray(requests) || requests.length === 0) {
      throw new BadRequestException('Requests array is required');
    }
    return this.agentsService.syncOfflineRequests(user.id, requests);
  }

  @Post('collect-cash')
  @Roles(UserRole.AGENT)
  async collectCash(
    @CurrentUser() user: AuthUser,
    @Body() data: CashCollectionDto
  ) {
    if (!data.amount || data.amount <= 0) {
      throw new BadRequestException('Valid amount is required');
    }
    if (!data.orderId) {
      throw new BadRequestException('Order ID is required');
    }
    return this.agentsService.recordCashCollection(user.id, data);
  }
}