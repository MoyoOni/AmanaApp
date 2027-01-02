import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { InviteVendorsDto, QuoteNotesDto, RequestNotesDto, ReviewRequestDto, ShareQuotesDto } from './dto/sourcing.dto';
import { SourcingService } from './sourcing.service';

// Finance can look at all of this, and changes nothing here
@Controller('admin')
@Roles(UserRole.ADMIN, UserRole.FINANCE)
export class SourcingController {
  constructor(private readonly sourcingService: SourcingService) {}

  @Get('requests/:id')
  getRequest(@Param('id') id: string) {
    return this.sourcingService.getRequest(id);
  }

  @Put('requests/:id/review')
  @Roles(UserRole.ADMIN)
  reviewRequest(@Param('id') id: string, @Body() dto: ReviewRequestDto, @CurrentUser() user: AuthUser) {
    return this.sourcingService.reviewRequest(id, dto, user.id);
  }

  @Post('requests/:id/ready')
  @Roles(UserRole.ADMIN)
  markReady(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.sourcingService.markReady(id, user.id);
  }

  @Patch('requests/:id/notes')
  @Roles(UserRole.ADMIN)
  updateRequestNotes(@Param('id') id: string, @Body() { internalNotes }: RequestNotesDto) {
    return this.sourcingService.updateRequestNotes(id, internalNotes);
  }

  @Get('requests/:id/vendors')
  getSuitableVendors(@Param('id') id: string) {
    return this.sourcingService.getSuitableVendors(id);
  }

  @Post('requests/:id/invitations')
  @Roles(UserRole.ADMIN)
  inviteVendors(@Param('id') id: string, @Body() dto: InviteVendorsDto, @CurrentUser() user: AuthUser) {
    return this.sourcingService.inviteVendors(id, dto, user.id);
  }

  @Put('requests/:id/shared-quotes')
  @Roles(UserRole.ADMIN)
  shareQuotes(@Param('id') id: string, @Body() dto: ShareQuotesDto, @CurrentUser() user: AuthUser) {
    return this.sourcingService.shareQuotes(id, dto, user.id);
  }

  @Patch('quotes/:id/notes')
  @Roles(UserRole.ADMIN)
  updateQuoteNotes(@Param('id') id: string, @Body() { adminNotes }: QuoteNotesDto) {
    return this.sourcingService.updateQuoteNotes(id, adminNotes);
  }
}
