import { Module } from '@nestjs/common';
import { BktController } from './bkt.controller';
import { BktV7Service } from './services/bkt-v7.service';
import { BktService } from './services/bkt.service';

@Module({
  controllers: [BktController],
  providers: [BktService, BktV7Service],
})
export class BktModule {}
