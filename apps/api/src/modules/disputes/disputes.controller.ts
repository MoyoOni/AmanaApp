import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

import { DisputesService } from './disputes.service';
import { CreateDisputeDto, DisputeReplyDto, DisputeSeverityDto, ListDisputesDto, SettleDisputeDto } from './dto/dispute.dto';

@Controller('disputes')
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post()
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDisputeDto) {
    return this.disputesService.create(user, dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAll(@Query() query: ListDisputesDto) {
    return this.disputesService.findAll(query);
  }

  // These must stay above ':id', which would otherwise match them
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getDisputeStats() {
    return this.disputesService.getDisputeStats();
  }

  @Get('analytics')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getDisputeAnalytics() {
    return this.disputesService.getDisputeAnalytics();
  }

  @Get('orders/:orderId')
  @Roles(UserRole.BUYER, UserRole.VENDOR)
  findForOrder(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.disputesService.findForOrder(user, orderId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOne(@Param('id') id: string) {
    return this.disputesService.findOne(id);
  }

  @Patch(':id/severity')
  @Roles(UserRole.ADMIN)
  setSeverity(@Param('id') id: string, @Body() { severity }: DisputeSeverityDto) {
    return this.disputesService.setSeverity(id, severity);
  }

  @Post(':id/replies')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN)
  reply(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: DisputeReplyDto) {
    return this.disputesService.reply(user, id, dto);
  }

  @Post(':id/investigate')
  @Roles(UserRole.ADMIN)
  investigate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.disputesService.investigate(id, user.id);
  }

  @Post(':id/settle')
  @Roles(UserRole.ADMIN)
  settle(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: SettleDisputeDto) {
    return this.disputesService.settle(id, user.id, dto);
  }
}
