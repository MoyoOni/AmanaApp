import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { IntegrationsService } from './integrations.service';
import { RefundsService } from './refunds.service';
import { ExternalApisController } from './external-apis.controller';

@Module({
  // Without a limit, one unanswered call would hold up the payments checked after it
  imports: [HttpModule.register({ timeout: 30_000 })],
  controllers: [ExternalApisController],
  providers: [IntegrationsService, RefundsService],
  exports: [IntegrationsService, RefundsService],
})
export class IntegrationsModule {}