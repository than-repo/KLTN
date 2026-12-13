import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import type {
  AdaptiveAttemptMasteryStatus,
  AdaptiveCourseRecord,
  IAdaptiveAttemptReadRepository,
  IAdaptiveLearningReadRepository,
} from '../interfaces/adaptive-learning-read.repository.interface';
import type { MasteryQueueKey } from '../interfaces/mastery-job.repository.interface';

@Injectable()
export class AdaptiveLearningReadRepository
  implements IAdaptiveLearningReadRepository, IAdaptiveAttemptReadRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async findAttemptMasteryStatus(
    { learnerId, courseId }: MasteryQueueKey,
    attemptId: string,
  ): Promise<AdaptiveAttemptMasteryStatus | null> {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: {
        id: attemptId,
        learnerId,
        assessment: {
          courseId,
          course: { status: 'PUBLISHED', isActive: true, deletedAt: null },
        },
      },
      select: {
        status: true,
        submittedAt: true,
        assessment: { select: { type: true } },
        masteryJob: { select: { status: true } },
      },
    });
    if (!attempt) return null;
    if (
      attempt.assessment.type !== 'QUIZ' ||
      attempt.submittedAt === null ||
      (attempt.status !== 'PASSED' && attempt.status !== 'FAILED')
    ) {
      return 'INELIGIBLE';
    }
    return attempt.masteryJob?.status ?? 'NOT_QUEUED';
  }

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
                parentId: true,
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
          ({ id, canonicalName, parentId, learnerAdaptiveLists }) => ({
            id,
            canonicalName,
            parentId,
            classification: learnerAdaptiveLists[0] ?? null,
          }),
        );

        const lessons = await tx.lesson.findMany({
          where: {
            isActive: true,
            deletedAt: null,
            section: { courseId, isActive: true, deletedAt: null },
          },
          orderBy: [
            { section: { sectionIndex: 'asc' } },
            { lessonIndex: 'asc' },
            { id: 'asc' },
          ],
          select: {
            id: true,
            title: true,
            lessonIndex: true,
            section: { select: { id: true, title: true, sectionIndex: true } },
            skills: {
              where: { courseId, isActive: true, deletedAt: null },
              orderBy: { id: 'asc' },
              select: { id: true },
            },
            learnerCompletions: {
              where: { learnerId },
              select: { firstCompletedAt: true, lastCompletedAt: true },
            },
            progress: {
              where: {
                completedAt: { not: null },
                enrollment: { userId: learnerId, courseId },
              },
              select: { completedAt: true },
            },
          },
        });
        const assessments = await tx.assessment.findMany({
          where: {
            courseId,
            type: 'QUIZ',
            status: 'PUBLISHED',
            isActive: true,
            deletedAt: null,
          },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            title: true,
            afterLessonId: true,
            isCertificateQuiz: true,
            availableFrom: true,
            availableUntil: true,
            attempts: {
              where: { learnerId, submittedAt: { not: null } },
              select: { id: true },
              take: 1,
            },
          },
        });
        const submittedAssessmentIds = new Set<string>();
        const assessmentSummaries = assessments.map(
          ({ attempts, ...assessment }) => {
            if (attempts.length > 0) submittedAssessmentIds.add(assessment.id);
            return assessment;
          },
        );
        return {
          skills,
          assessments: assessmentSummaries,
          submittedAssessmentIds,
          lessons: lessons.map((lesson) => ({
            id: lesson.id,
            title: lesson.title,
            sectionId: lesson.section.id,
            sectionTitle: lesson.section.title,
            sectionIndex: lesson.section.sectionIndex,
            lessonIndex: lesson.lessonIndex,
            skillIds: lesson.skills.map(({ id }) => id),
            firstCompletedAt:
              lesson.learnerCompletions[0]?.firstCompletedAt ??
              (lesson.skills.length === 0
                ? (lesson.progress[0]?.completedAt ?? null)
                : null),
            lastCompletedAt:
              lesson.learnerCompletions[0]?.lastCompletedAt ?? null,
          })),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
