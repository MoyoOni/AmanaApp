import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { Roles } from '../auth/decorators/roles.decorator';
import { InviteVendorsDto, QuoteNotesDto, RequestNotesDto, ReviewRequestDto, ShareQuotesDto } from './dto/sourcing.dto';
import { SourcingService } from './sourcing.service';

@Controller('admin')
@Roles(UserRole.ADMIN, UserRole.FINANCE)
export class SourcingController {
  constructor(private readonly sourcingService: SourcingService) {}

  @Get('requests/:id')
  getRequest(@Param('id') id: string) {
    return this.sourcingService.getRequest(id);
  }

  @Put('requests/:id/review')
  reviewRequest(@Param('id') id: string, @Body() dto: ReviewRequestDto) {
    return this.sourcingService.reviewRequest(id, dto);
  }

  @Post('requests/:id/ready')
  markReady(@Param('id') id: string) {
    return this.sourcingService.markReady(id);
  }

  @Patch('requests/:id/notes')
  updateRequestNotes(@Param('id') id: string, @Body() { internalNotes }: RequestNotesDto) {
    return this.sourcingService.updateRequestNotes(id, internalNotes);
  }

  @Get('requests/:id/vendors')
  getSuitableVendors(@Param('id') id: string) {
    return this.sourcingService.getSuitableVendors(id);
  }

  @Post('requests/:id/invitations')
  inviteVendors(@Param('id') id: string, @Body() dto: InviteVendorsDto) {
    return this.sourcingService.inviteVendors(id, dto);
  }

  @Put('requests/:id/shared-quotes')
  shareQuotes(@Param('id') id: string, @Body() dto: ShareQuotesDto) {
    return this.sourcingService.shareQuotes(id, dto);
  }

  @Patch('quotes/:id/notes')
  updateQuoteNotes(@Param('id') id: string, @Body() { adminNotes }: QuoteNotesDto) {
    return this.sourcingService.updateQuoteNotes(id, adminNotes);
  }
}
