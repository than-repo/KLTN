import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import type {
  CourseStreakScope,
  CourseStudyHeartbeat,
  CourseStudyHeartbeatWrite,
  ICourseStreakRepository,
} from '../interfaces/course-streak.repository.interface';

function visibleCourse(courseId: string): Prisma.CourseWhereInput {
  return { id: courseId, status: 'PUBLISHED', isActive: true, deletedAt: null };
}

@Injectable()
export class CourseStreakRepository implements ICourseStreakRepository {
  constructor(private readonly prisma: PrismaService) {}

  findStudyDays(
    scope: CourseStreakScope,
    today: Date,
    targetMilliseconds: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const enrollment = await tx.enrollment.findFirst({
        where: {
          userId: scope.learnerId,
          courseId: scope.courseId,
          status: { in: ['ACTIVE', 'COMPLETED'] },
          certificate: null,
          isActive: true,
          deletedAt: null,
          user: { role: 'LEARNER', isActive: true },
        },
        select: { id: true },
      });
      if (!enrollment) return 'enrollment' as const;

      const course = await tx.course.findFirst({
        where: visibleCourse(scope.courseId),
        select: { id: true },
      });
      if (!course) return 'course' as const;

      return tx.learnerCourseStudyDay.findMany({
        where: {
          ...scope,
          activityDate: { lte: today },
          OR: [
            { activityDate: today },
            { activeMilliseconds: { gte: targetMilliseconds } },
          ],
        },
        orderBy: { activityDate: 'asc' },
        select: { activityDate: true, activeMilliseconds: true },
      });
    });
  }

  writeHeartbeat(
    scope: CourseStreakScope,
    lessonId: string,
    decide: (latest: CourseStudyHeartbeat | null) => CourseStudyHeartbeatWrite,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const [enrollment] = await tx.$queryRaw<{ id: string }[]>`
        SELECT e.id FROM enrollments e
        WHERE e.userId = ${scope.learnerId} AND e.courseId = ${scope.courseId}
          AND e.isActive = TRUE AND e.deletedAt IS NULL
          AND e.status IN ('ACTIVE', 'COMPLETED')
          AND NOT EXISTS (
            SELECT 1 FROM course_certificates c WHERE c.enrollmentId = e.id
          )
          AND EXISTS (
            SELECT 1 FROM users u
            WHERE u.id = e.userId AND u.isActive = TRUE AND u.role = 'LEARNER'
          )
        FOR UPDATE
      `;
        if (!enrollment) return 'enrollment' as const;

        const course = await tx.course.findFirst({
          where: visibleCourse(scope.courseId),
          select: { id: true },
        });
        if (!course) return 'course' as const;

        const lesson = await tx.lesson.findFirst({
          where: {
            id: lessonId,
            isActive: true,
            deletedAt: null,
            section: {
              courseId: scope.courseId,
              isActive: true,
              deletedAt: null,
              course: visibleCourse(scope.courseId),
            },
            files: { some: { deletedAt: null } },
          },
          select: { id: true },
        });
        if (!lesson) return 'lesson' as const;

        const latest = await tx.learnerCourseStudyDay.findFirst({
          where: scope,
          orderBy: { activityDate: 'desc' },
          select: {
            activityDate: true,
            activeMilliseconds: true,
            heartbeatAt: true,
            heartbeatCursor: true,
          },
        });
        const { today, previousDay } = decide(latest);

        if (previousDay) {
          await tx.learnerCourseStudyDay.update({
            where: {
              learnerId_courseId_activityDate: {
                ...scope,
                activityDate: previousDay.activityDate,
              },
            },
            data: { activeMilliseconds: previousDay.activeMilliseconds },
          });
        }

        const { activityDate, ...heartbeat } = today;
        await tx.learnerCourseStudyDay.upsert({
          where: {
            learnerId_courseId_activityDate: { ...scope, activityDate },
          },
          create: { ...scope, ...today },
          update: heartbeat,
        });
        return today;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
