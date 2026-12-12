import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { join } from 'node:path';
import { CourseRepository } from './repositories/course.repository';

import { PrismaService } from 'src/core/database/prisma.service';
import { PrismaModule } from 'src/core/database/prisma.module';
import { CategoryRepository } from './repositories/category.repository';
import { CATEGORY_REPOSITORY } from './repositories/category-repository.token';
import { CategoriesService } from './services/categories.service';
import { COURSE_REPOSITORY } from './repositories/course-repository.token';
import { CoursesService } from './services/courses.service';
import { COURSE_SECTION_REPOSITORY } from './repositories/course-section-repository.token';
import { CourseSectionRepository } from './repositories/course-section-repository';
import { FILE_MEDIA_REPOSITORY } from './repositories/file-media.repository.token';
import { FileMediaRepository } from './repositories/file-media.repository';
import { LESSON_REPOSITORY } from './repositories/lesson-repository.token';
import { LessonRepository } from './repositories/lesson.repository';
import { LessonsService } from './services/lessons.service';
import { FileMediaService } from './services/file-media.service';
import { CourseSectionsService } from './services/course-sections.service';
import { PublicCoursesController } from './controllers/public-courses.controller';
import { InstructorCoursesController } from './controllers/instructor-course.controller';
import { ReviewerCoursesController } from './controllers/reviewer-courses.controller';
import { ReviewerCoursesService } from './services/reviewer-courses.service';

import { CourseReviewRepository } from './repositories/course-review.repository';
import { COURSE_REVIEW_REPOSITORY } from './repositories/course-review-repository.token';
import { CourseAccessService } from './services/course-access.service';
import { AdminCoursesController } from './controllers/admin-courses.controller';
import { CourseReviewAuthorizationService } from './services/course-review-authorization.service';
import { REVIEWER_CATEGORY_AUTHORIZATION_REPOSITORY } from './repositories/reviewer-category-authorization-repository.token';
import { ReviewerCategoryAuthorizationRepository } from './repositories/reviewer-category-authorization.repository';
import { SkillModule } from '../skill/skill.module';
import { AuthModule } from '../auth/auth.module';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { LearningModule } from '../learning/learning.module';
import {
  LessonMediaStorage,
  lessonMediaRoot,
} from '../../core/storage/lesson-media/lesson-media.storage';
import {
  InstructorLessonMediaController,
  LessonMediaContentController,
  LessonMediaWriteGuard,
} from './controllers/lesson-media.controller';
import { LessonMediaService } from './services/lesson-media.service';

@Module({
  providers: [
    PrismaService,

    //Category
    CategoriesService,
    {
      provide: CATEGORY_REPOSITORY,
      useClass: CategoryRepository,
    },

    //Course
    {
      provide: COURSE_REPOSITORY,
      useClass: CourseRepository,
    },
    CoursesService,

    //SectionCourse
    {
      provide: COURSE_SECTION_REPOSITORY,
      useClass: CourseSectionRepository,
    },
    CourseSectionsService,

    //Lesson
    {
      provide: LESSON_REPOSITORY,
      useClass: LessonRepository,
    },
    LessonsService,

    //FileMedia
    {
      provide: FILE_MEDIA_REPOSITORY,
      useClass: FileMediaRepository,
    },
    FileMediaService,
    LessonMediaStorage,
    LessonMediaService,
    LessonMediaWriteGuard,

    //Reviewer
    ReviewerCoursesService,
    CourseReviewAuthorizationService,
    CourseAccessService,
    {
      provide: COURSE_REVIEW_REPOSITORY,
      useClass: CourseReviewRepository,
    },
    {
      provide: REVIEWER_CATEGORY_AUTHORIZATION_REPOSITORY,
      useClass: ReviewerCategoryAuthorizationRepository,
    },
  ],
  exports: [CourseAccessService, CoursesService],
  imports: [
    PrismaModule,
    forwardRef(() => SkillModule),
    AuthModule,
    EnrollmentsModule,
    LearningModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        dest: join(lessonMediaRoot(config), '.staging'),
      }),
    }),
  ],
  controllers: [
    PublicCoursesController,
    InstructorCoursesController,
    ReviewerCoursesController,
    AdminCoursesController,
    InstructorLessonMediaController,
    LessonMediaContentController,
  ],
})
export class CoursesModule {}
