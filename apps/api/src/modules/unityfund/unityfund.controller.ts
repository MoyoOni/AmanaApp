import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common';
import { CreatePoolDto } from './dto/create-pool.dto';
import { UnityFundService } from './unityfund.service';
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
    @Body() data: CreatePoolDto
  ) {
    return this.unityfundService.createPool(user.id, data);
  }

  @Get('pools')
  // Open to any authenticated user
  async getPools() {
    return this.unityfundService.getActivePools();
  }

  // Investing has no route in this release: see AM-006 in the product backlog
}
