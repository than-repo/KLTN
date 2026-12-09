import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import type {
  AdaptiveCourseRecord,
  IAdaptiveLearningReadRepository,
} from '../interfaces/adaptive-learning-read.repository.interface';
import type { MasteryQueueKey } from '../interfaces/mastery-job.repository.interface';

@Injectable()
export class AdaptiveLearningReadRepository implements IAdaptiveLearningReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  findCoursePath({
    learnerId,
    courseId,
  }: MasteryQueueKey): Promise<AdaptiveCourseRecord | null> {
    return this.prisma.$transaction(
      async (tx) => {
        const course = await tx.course.findFirst({
          where: {
            id: courseId,
            status: 'PUBLISHED',
            isActive: true,
            deletedAt: null,
          },
          select: {
            skills: {
              where: { isActive: true, deletedAt: null },
              orderBy: [{ canonicalName: 'asc' }, { id: 'asc' }],
              select: {
                id: true,
                canonicalName: true,
                learnerAdaptiveLists: {
                  where: { learnerId, courseId },
                  select: {
                    status: true,
                    pendingAnswerCount: true,
                    evaluatedAnswerCount: true,
                    evaluatedMastery: true,
                    evaluatedAt: true,
                    lastOkayMastery: true,
                    lastOkayAt: true,
                  },
                },
              },
            },
          },
        });
        if (!course) return null;

        const skills = course.skills.map(
          ({ id, canonicalName, learnerAdaptiveLists }) => ({
            id,
            canonicalName,
            classification: learnerAdaptiveLists[0] ?? null,
          }),
        );
        const flaggedIds = skills
          .filter(
            ({ classification }) =>
              classification?.status === 'WEAK' ||
              classification?.status === 'REVIEW',
          )
          .map(({ id }) => id);
        if (flaggedIds.length === 0) return { skills, lessons: [] };

        const lessons = await tx.lesson.findMany({
          where: {
            isActive: true,
            deletedAt: null,
            section: { courseId, isActive: true, deletedAt: null },
            skills: { some: { id: { in: flaggedIds } } },
          },
          select: {
            id: true,
            title: true,
            lessonIndex: true,
            section: { select: { sectionIndex: true } },
            skills: { where: { id: { in: flaggedIds } }, select: { id: true } },
            learnerCompletions: {
              where: { learnerId },
              select: { firstCompletedAt: true, lastCompletedAt: true },
            },
          },
        });
        return {
          skills,
          lessons: lessons.map((lesson) => ({
            id: lesson.id,
            title: lesson.title,
            sectionIndex: lesson.section.sectionIndex,
            lessonIndex: lesson.lessonIndex,
            skillIds: lesson.skills.map(({ id }) => id),
            firstCompletedAt:
              lesson.learnerCompletions[0]?.firstCompletedAt ?? null,
            lastCompletedAt:
              lesson.learnerCompletions[0]?.lastCompletedAt ?? null,
          })),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
