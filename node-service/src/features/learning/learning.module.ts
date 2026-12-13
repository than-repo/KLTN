import { Module } from '@nestjs/common';
import { LearnerCoursesController } from './controllers/learning-courses.controller';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { LearningCoursesService } from './services/learning-courses.service';
import { LearningCourseRepository } from './repositories/learning-course.repository';
import { LEARNING_COURSE_REPOSITORY } from './repositories/learning-course.repository.token';
import { LearnerCoursesV2Controller } from './controllers/learning-courses-v2.controller';
import { LearningCoursesV2Service } from './services/learning-courses-v2.service';
import { LEARNING_COURSE_V2_REPOSITORY } from './repositories/learning-course-v2.repository.token';
import { LearningProgressController } from './controllers/learning-progress.controller';
import { LEARNING_PROGRESS_REPOSITORY } from './interfaces/learning-progress.repository.interface';
import { LearningProgressRepository } from './repositories/learning-progress.repository';
import { LearningProgressService } from './services/learning-progress.service';
import { LearningCourseV2Repository } from './repositories/learning-course-v2.repository';

@Module({
  imports: [EnrollmentsModule],
  exports: [LearningCoursesV2Service],
  controllers: [
    LearnerCoursesController,
    LearnerCoursesV2Controller,
    LearningProgressController,
  ],
  providers: [
    LearningCoursesService,
    LearningCoursesV2Service,
    LearningProgressService,
    {
      provide: LEARNING_PROGRESS_REPOSITORY,
      useClass: LearningProgressRepository,
    },
    {
      provide: LEARNING_COURSE_REPOSITORY,
      useClass: LearningCourseRepository,
    },
    {
      provide: LEARNING_COURSE_V2_REPOSITORY,
      useClass: LearningCourseV2Repository,
    },
  ],
})
export class LearningModule {}
