import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { SourcingController } from './sourcing.controller';
import { SourcingService } from './sourcing.service';

@Module({
  controllers: [AdminController, SourcingController],
  providers: [AdminService, SourcingService],
})
export class AdminModule {}