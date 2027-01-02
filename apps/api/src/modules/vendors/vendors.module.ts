import { Module } from '@nestjs/common';
import { VendorsService } from './vendors.service';
import { BankDetailsService } from './bank-details.service';
import { VendorsController } from './vendors.controller';

@Module({
  controllers: [VendorsController],
  providers: [VendorsService, BankDetailsService],
  exports: [VendorsService, BankDetailsService],
})
export class VendorsModule {}