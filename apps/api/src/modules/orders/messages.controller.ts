import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { SendMessageDto } from './dto/send-message.dto';
import { MessagesService } from './messages.service';

@Controller('orders/:orderId/messages')
@Roles(UserRole.BUYER, UserRole.ADMIN, UserRole.FINANCE)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.messagesService.list(orderId, user);
  }

  @Post()
  @Roles(UserRole.BUYER, UserRole.ADMIN)
  send(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string, @Body() dto: SendMessageDto) {
    return this.messagesService.send(orderId, user, dto.body);
  }
}
