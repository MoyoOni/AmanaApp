import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './application.service';
import { VettingController } from './vetting.controller';
import { VettingService } from './vetting.service';
import { VendorsService } from './vendors.service';
import { BankDetailsService } from './bank-details.service';
import { VendorsController } from './vendors.controller';

@Module({
  imports: [FilesModule],
  // Its 'me' routes must come before ':id'
  controllers: [ApplicationController, VettingController, VendorsController],
  providers: [VendorsService, BankDetailsService, ApplicationService, VettingService],
  exports: [VendorsService, BankDetailsService, VettingService],
})
export class VendorsModule {}