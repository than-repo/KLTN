import { Module } from '@nestjs/common';
import { PrismaModule } from './core/database/prisma.module';
import { HealthModule } from './core/health/health.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ResponseFormattingInterceptor } from './common/interceptors/response-formatting.interceptor';
import { AuthModule } from './features/auth/auth.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { UsersModule } from './features/users/users.module';
import { ScheduleModule } from '@nestjs/schedule';
import { UploadModule } from './features/upload/upload.module';
import { CoursesModule } from './features/courses/courses.module';
import { EnrollmentsModule } from './features/enrollments/enrollments.module';
import { LearningModule } from './features/learning/learning.module';
import { PaymentsModule } from './features/payment/payments.module';
import vnpayConfig from './config/vnpay.config';
import { AssessmentsModule } from './features/assessments/assessments.module';
import { SkillModule } from './features/skill/skill.module';
import { BktModule } from './features/bkt/bkt.module';
import { FeedbackModule } from './features/feedback/feedback.module';

@Module({
  imports: [
    // Production rate limiting for auth endpoints
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          ttl: configService.getOrThrow<number>('THROTTLE_TTL'),
          limit: configService.getOrThrow<number>('THROTTLE_LIMIT'),
        },
      ],
    }),
    ConfigModule.forRoot({
      ignoreEnvFile: process.env.NODE_ENV === 'production',
      envFilePath: '.development.env',
      isGlobal: true,
      load: [vnpayConfig],
    }),
    HealthModule,
    UsersModule,
    PrismaModule,
    AuthModule,
    ScheduleModule.forRoot(),
    UploadModule,
    CoursesModule,
    EnrollmentsModule,
    LearningModule,
    PaymentsModule,
    AssessmentsModule,
    FeedbackModule,
    SkillModule,
    BktModule,
  ],
  controllers: [],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ResponseFormattingInterceptor },

    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
