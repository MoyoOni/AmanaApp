import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';

@Module({
  controllers: [OrdersController, MessagesController],
  providers: [OrdersService, MessagesService],
  exports: [OrdersService],
})
export class OrdersModule {}