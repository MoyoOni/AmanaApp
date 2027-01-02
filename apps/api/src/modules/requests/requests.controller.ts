import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { RequestsService } from './requests.service';
import { AskForChangesDto } from './dto/ask-for-changes.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { RejectQuoteDto } from './dto/reject-quote.dto';
import { SaveDraftDto, UpdateDraftDto } from './dto/save-draft.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

@Controller('requests')
@Roles(UserRole.BUYER)
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRequestDto) {
    return this.requestsService.create(user.id, dto);
  }

  @Post('drafts')
  createDraft(@CurrentUser() user: AuthUser, @Body() dto: SaveDraftDto) {
    return this.requestsService.createDraft(user.id, dto);
  }

  @Put('drafts/:id')
  updateDraft(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateDraftDto) {
    return this.requestsService.updateDraft(id, user.id, dto);
  }

  // Saves the changes and, if the request is still a draft, submits it
  @Put(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateRequestDto) {
    return this.requestsService.update(id, user.id, dto);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.requestsService.cancel(id, user.id);
  }

  @Post(':id/quotes/:quoteId/reject')
  rejectQuote(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('quoteId') quoteId: string,
    @Body() dto: RejectQuoteDto,
  ) {
    return this.requestsService.rejectQuote(id, quoteId, user.id, dto.reason);
  }

  @Post(':id/quotes/:quoteId/changes')
  askForChanges(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('quoteId') quoteId: string,
    @Body() dto: AskForChangesDto,
  ) {
    return this.requestsService.askForChanges(id, quoteId, user.id, dto.changes);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.requestsService.findAll(user.id);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.requestsService.findOne(id, user.id);
  }
}
