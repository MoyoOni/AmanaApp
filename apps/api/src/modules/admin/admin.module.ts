import { Module } from '@nestjs/common';
import { VendorsModule } from '../vendors/vendors.module';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { SourcingController } from './sourcing.controller';
import { SourcingService } from './sourcing.service';

@Module({
  imports: [VendorsModule],
  controllers: [AdminController, SourcingController],
  providers: [AdminService, SourcingService],
})
export class AdminModule {}