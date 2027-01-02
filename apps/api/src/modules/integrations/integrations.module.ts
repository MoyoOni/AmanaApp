import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { IntegrationsService } from './integrations.service';
import { RefundsService } from './refunds.service';
import { ExternalApisController } from './external-apis.controller';

@Module({
  imports: [HttpModule],
  controllers: [ExternalApisController],
  providers: [IntegrationsService, RefundsService],
  exports: [IntegrationsService, RefundsService],
})
export class IntegrationsModule {}