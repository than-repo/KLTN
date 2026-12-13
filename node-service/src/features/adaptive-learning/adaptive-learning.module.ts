import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/core/database/prisma.module';
import { BktModule } from '../bkt/bkt.module';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { LearnerAdaptiveAttemptController } from './controllers/learner-adaptive-attempt.controller';
import { LearnerAdaptiveLearningController } from './controllers/learner-adaptive-learning.controller';
import { LearnerCourseStreakController } from './controllers/learner-course-streak.controller';
import { COURSE_STREAK_REPOSITORY } from './interfaces/course-streak.repository.interface';
import { AdaptiveLearningReadRepository } from './repositories/adaptive-learning-read.repository';
import { ADAPTIVE_LEARNING_READ_REPOSITORY } from './repositories/adaptive-learning-read.repository.token';
import { CourseStreakRepository } from './repositories/course-streak.repository';
import { MasteryJobRepository } from './repositories/mastery-job.repository';
import { MASTERY_JOB_REPOSITORY } from './repositories/mastery-job.repository.token';
import { AdaptiveAttemptPathService } from './services/adaptive-attempt-path.service';
import { AdaptiveLearningQueryService } from './services/adaptive-learning-query.service';
import { CourseStreakService } from './services/course-streak.service';
import { MasteryClassificationService } from './services/mastery-classification.service';
import { MasteryJobAssignmentService } from './services/mastery-job-assignment.service';
import { MasteryJobProcessorService } from './services/mastery-job-processor.service';
import { MasteryWorker } from './workers/mastery.worker';

@Module({
  imports: [PrismaModule, BktModule, EnrollmentsModule],
  controllers: [
    LearnerAdaptiveLearningController,
    LearnerAdaptiveAttemptController,
    LearnerCourseStreakController,
  ],
  providers: [
    MasteryJobAssignmentService,
    MasteryJobProcessorService,
    MasteryClassificationService,
    AdaptiveLearningQueryService,
    CourseStreakService,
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
    {
      provide: COURSE_STREAK_REPOSITORY,
      useClass: CourseStreakRepository,
    },
  ],
  exports: [MasteryJobAssignmentService],
})
export class AdaptiveLearningModule {}
