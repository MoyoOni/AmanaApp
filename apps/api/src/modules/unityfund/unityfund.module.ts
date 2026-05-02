import { Module } from '@nestjs/common';
import { UnityFundController } from './unityfund.controller';
import { UnityFundService } from './unityfund.service';

@Module({
  controllers: [UnityFundController],
  providers: [UnityFundService],
  exports: [UnityFundService],
})
export class UnityFundModule {}