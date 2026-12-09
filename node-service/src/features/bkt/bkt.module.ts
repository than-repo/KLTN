import { Module } from '@nestjs/common';
import { BktController } from './bkt.controller';
import { BktAssessmentService } from './services/bkt-assessment.service';
import { BktService } from './services/bkt.service';

@Module({
  controllers: [BktController],
  providers: [BktService, BktAssessmentService],
  exports: [BktAssessmentService],
})
export class BktModule {}
