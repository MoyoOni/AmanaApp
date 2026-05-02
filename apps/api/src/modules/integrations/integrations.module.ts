import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { IntegrationsService } from './integrations.service';
import { ExternalApisController } from './external-apis.controller';

@Module({
  imports: [HttpModule],
  controllers: [ExternalApisController],
  providers: [IntegrationsService],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}