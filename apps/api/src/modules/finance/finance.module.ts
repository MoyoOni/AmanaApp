import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { VendorsModule } from '../vendors/vendors.module';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

@Module({
  imports: [IntegrationsModule, VendorsModule],
  controllers: [FinanceController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}