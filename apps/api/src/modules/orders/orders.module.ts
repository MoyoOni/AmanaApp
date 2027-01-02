import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';

@Module({
  imports: [IntegrationsModule],
  controllers: [OrdersController, MessagesController],
  providers: [OrdersService, MessagesService],
  exports: [OrdersService],
})
export class OrdersModule {}