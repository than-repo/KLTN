import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/core/database/prisma.module';
import { BktModule } from '../bkt/bkt.module';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { LearnerAdaptiveAttemptController } from './controllers/learner-adaptive-attempt.controller';
import { LearnerAdaptiveLearningController } from './controllers/learner-adaptive-learning.controller';
import { AdaptiveLearningReadRepository } from './repositories/adaptive-learning-read.repository';
import { ADAPTIVE_LEARNING_READ_REPOSITORY } from './repositories/adaptive-learning-read.repository.token';
import { MasteryJobRepository } from './repositories/mastery-job.repository';
import { MASTERY_JOB_REPOSITORY } from './repositories/mastery-job.repository.token';
import { AdaptiveAttemptPathService } from './services/adaptive-attempt-path.service';
import { AdaptiveLearningQueryService } from './services/adaptive-learning-query.service';
import { MasteryClassificationService } from './services/mastery-classification.service';
import { MasteryJobAssignmentService } from './services/mastery-job-assignment.service';
import { MasteryJobProcessorService } from './services/mastery-job-processor.service';
import { MasteryWorker } from './workers/mastery.worker';

@Module({
  imports: [PrismaModule, BktModule, EnrollmentsModule],
  controllers: [
    LearnerAdaptiveLearningController,
    LearnerAdaptiveAttemptController,
  ],
  providers: [
    MasteryJobAssignmentService,
    MasteryJobProcessorService,
    MasteryClassificationService,
    AdaptiveLearningQueryService,
    AdaptiveAttemptPathService,
    MasteryWorker,
    {
      provide: MASTERY_JOB_REPOSITORY,
      useClass: MasteryJobRepository,
    },
    {
      provide: ADAPTIVE_LEARNING_READ_REPOSITORY,
      useClass: AdaptiveLearningReadRepository,
    },
  ],
  exports: [MasteryJobAssignmentService],
})
export class AdaptiveLearningModule {}
