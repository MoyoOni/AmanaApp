import { Controller, Post, Get, Body, UseGuards, BadRequestException } from '@nestjs/common';
import { UnityFundService, CreateFundingPoolDto, CreateInvestmentDto } from './unityfund.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Controller('unityfund')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UnityFundController {
  constructor(private readonly unityfundService: UnityFundService) {}

  @Post('pools')
  @Roles(UserRole.ADMIN, UserRole.FINANCE) // Strict capital creation limits
  async createPool(
    @CurrentUser() user: AuthUser,
    @Body() data: CreateFundingPoolDto
  ) {
    if (data.totalAmount <= 0) {
      throw new BadRequestException('Total amount must be positive');
    }
    return this.unityfundService.createPool(user.id, data);
  }

  @Get('pools')
  // Open to any authenticated user
  async getPools() {
    return this.unityfundService.getActivePools();
  }

  @Post('invest')
  // Open to any authenticated user 
  async invest(
    @CurrentUser() user: AuthUser,
    @Body() data: CreateInvestmentDto
  ) {
    if (data.amount <= 0) {
      throw new BadRequestException('Investment amount must be positive');
    }
    return this.unityfundService.invest(user.id, data);
  }
}