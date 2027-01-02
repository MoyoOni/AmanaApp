import { HttpModule } from '@nestjs/axios';
import { Global, Module } from '@nestjs/common';

import { MessageSender } from './message-sender.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

// Global, because almost every module has something to tell people
@Global()
@Module({
  imports: [HttpModule.register({ timeout: 15_000 })],
  controllers: [NotificationsController],
  providers: [NotificationsService, MessageSender],
  exports: [NotificationsService, MessageSender],
})
export class NotificationsModule {}
