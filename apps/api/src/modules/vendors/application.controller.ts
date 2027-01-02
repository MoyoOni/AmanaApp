import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Post, Put, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_UPLOAD_MB, VENDOR_DOCUMENT_KINDS, type VendorDocumentKind } from '@amana/core';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import type { UploadedContent } from '../files/files.service';

import { ApplicationService } from './application.service';
import { VendorApplicationDto } from './dto/application.dto';

const KINDS = Object.fromEntries(VENDOR_DOCUMENT_KINDS.map((kind) => [kind, kind]));

// Applicants sign up as buyers, and become vendors when Amana approves them
@Controller('vendors')
@Roles(UserRole.BUYER, UserRole.VENDOR)
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Get('me/application')
  getOwn(@CurrentUser() user: AuthUser) {
    return this.applicationService.getOwn(user.id);
  }

  @Put('me/application')
  save(@CurrentUser() user: AuthUser, @Body() dto: VendorApplicationDto) {
    return this.applicationService.save(user.id, dto);
  }

  @Post('me/application/submit')
  submit(@CurrentUser() user: AuthUser) {
    return this.applicationService.submit(user.id);
  }

  @Post('me/documents/:kind')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0 } }))
  addDocument(
    @CurrentUser() user: AuthUser,
    @Param('kind', new ParseEnumPipe(KINDS)) kind: VendorDocumentKind,
    @UploadedFile() file?: UploadedContent,
  ) {
    return this.applicationService.addDocument(user.id, kind, file);
  }

  @Delete('me/documents/:id')
  removeDocument(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.applicationService.removeDocument(user.id, id);
  }

  @Get('documents/:id/link')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  createLink(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.applicationService.createLink(id, user);
  }
}
