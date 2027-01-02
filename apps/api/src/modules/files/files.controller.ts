import { Body, Controller, Delete, Get, Param, Post, Put, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_UPLOAD_MB } from '@amana/core';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

import { ShareFileDto } from './dto/share-file.dto';
import { FilesService, type UploadedContent } from './files.service';

const OneFile = () => FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0 } });

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('requests/:requestId')
  @Roles(UserRole.BUYER)
  @UseInterceptors(OneFile())
  addToRequest(@CurrentUser() user: AuthUser, @Param('requestId') requestId: string, @UploadedFile() file?: UploadedContent) {
    return this.filesService.addToRequest(requestId, user.id, file);
  }

  @Post('orders/:orderId')
  @Roles(UserRole.BUYER, UserRole.ADMIN)
  @UseInterceptors(OneFile())
  addToOrder(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string, @UploadedFile() file?: UploadedContent) {
    return this.filesService.addToOrder(orderId, user, file);
  }

  @Post('disputes/:disputeId')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN)
  @UseInterceptors(OneFile())
  addToDispute(@CurrentUser() user: AuthUser, @Param('disputeId') disputeId: string, @UploadedFile() file?: UploadedContent) {
    return this.filesService.addToDispute(disputeId, user, file);
  }

  @Get(':id/link')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  createLink(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.filesService.createLink(id, user);
  }

  @Put(':id/sharing')
  @Roles(UserRole.ADMIN)
  shareWithVendors(@Param('id') id: string, @Body() { shared }: ShareFileDto) {
    return this.filesService.shareWithVendors(id, shared);
  }

  @Delete(':id')
  @Roles(UserRole.BUYER)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.filesService.removeFromRequest(id, user.id);
  }
}
