import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

import { RequestInfoDto, VendorChecksDto } from './dto/application.dto';
import { VettingService } from './vetting.service';

@Controller('admin/vendors')
@Roles(UserRole.ADMIN)
export class VettingController {
  constructor(private readonly vettingService: VettingService) {}

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOne(@Param('id') id: string) {
    return this.vettingService.findOne(id);
  }

  @Put(':id/checks')
  saveChecks(@Param('id') id: string, @Body() { checks }: VendorChecksDto, @CurrentUser() user: AuthUser) {
    return this.vettingService.saveChecks(id, checks, user.id);
  }

  @Post(':id/info-request')
  requestInfo(@Param('id') id: string, @Body() { note }: RequestInfoDto) {
    return this.vettingService.requestInfo(id, note);
  }
}
