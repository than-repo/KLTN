import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/core/database/prisma.module';
import { AssessmentsModule } from '../assessments/assessments.module';
import { AuthModule } from '../auth/auth.module';
import { AdminFeedbackController } from './controllers/admin-feedback.controller';
import { LearnerFeedbackController } from './controllers/learner-feedback.controller';
import { PublicFeedbackController } from './controllers/public-feedback.controller';
import { FEEDBACK_REPOSITORY } from './interfaces/feedback.repository.interface';
import { FeedbackRepository } from './repositories/feedback.repository';
import { FeedbackService } from './services/feedback.service';

@Module({
  imports: [PrismaModule, AuthModule, AssessmentsModule],
  controllers: [
    LearnerFeedbackController,
    PublicFeedbackController,
    AdminFeedbackController,
  ],
  providers: [
    FeedbackService,
    { provide: FEEDBACK_REPOSITORY, useClass: FeedbackRepository },
  ],
})
export class FeedbackModule {}
