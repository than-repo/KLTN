import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { LearningProgressRepository } from '../../learning/repositories/learning-progress.repository';
import type {
  CertificationScope,
  CertificationSession,
  CourseFeedbackInput,
  EvaluateCourseCertification,
  ICourseCertificationRepository,
} from '../interfaces/course-certification.repository.interface';

const certificateQuizFilter = {
  type: 'QUIZ',
  status: 'PUBLISHED',
  isCertificateQuiz: true,
  isActive: true,
  deletedAt: null,
} satisfies Prisma.AssessmentWhereInput;

export async function lockCertificationSession(
  tx: Prisma.TransactionClient,
  scope: CertificationScope,
): Promise<CertificationSession | null> {
  const { learnerId, courseId } = scope;
  const [locked] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM enrollments
    WHERE userId = ${learnerId} AND courseId = ${courseId}
      AND status = 'ACTIVE' AND isActive = TRUE AND deletedAt IS NULL
    FOR UPDATE
  `;
  if (!locked) return null;
  return buildCertificationSession(tx, scope, locked.id);
}

export async function buildCertificationSession(
  tx: Prisma.TransactionClient,
  { learnerId, courseId }: CertificationScope,
  enrollmentId: string,
): Promise<CertificationSession | null> {
  const enrollment = await tx.enrollment.findFirst({
    where: {
      id: enrollmentId,
      userId: learnerId,
      courseId,
      certificate: null,
      user: { isActive: true, role: 'LEARNER' },
      course: {
        status: 'PUBLISHED',
        isActive: true,
        deletedAt: null,
        certificateEnabled: true,
      },
    },
    select: {
      user: { select: { fullName: true } },
      course: { select: { title: true } },
    },
  });
  if (!enrollment) return null;

  return {
    getLessons: () =>
      LearningProgressRepository.readCourseLessons(
        tx,
        courseId,
        learnerId,
        enrollmentId,
      ),
    getRequiredQuizzes: () =>
      tx.assessment.findMany({
        where: { courseId, ...certificateQuizFilter },
        select: {
          id: true,
          attempts: {
            where: {
              learnerId,
              status: { in: ['GRADED', 'PASSED', 'FAILED'] },
              submittedAt: { not: null },
              score: { not: null },
              maxScore: { gt: 0 },
            },
            select: { score: true, maxScore: true },
          },
        },
      }),
    async issue(award, progressPercentage) {
      const { issuedAt } = await tx.courseCertificate.create({
        data: {
          ...award,
          enrollmentId,
          learnerName: enrollment.user.fullName,
          courseTitle: enrollment.course.title,
        },
        select: { issuedAt: true },
      });
      await tx.enrollment.update({
        where: { id: enrollmentId },
        data: {
          status: 'COMPLETED',
          completedAt: issuedAt,
          progressPercentage,
        },
      });
    },
  };
}

@Injectable()
export class CourseCertificationRepository implements ICourseCertificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findCertificate({ learnerId, courseId }: CertificationScope) {
    const certificate = await this.prisma.courseCertificate.findFirst({
      where: { enrollment: { userId: learnerId, courseId } },
      select: {
        id: true,
        learnerName: true,
        courseTitle: true,
        level: true,
        averageScore: true,
        issuedAt: true,
      },
    });
    if (!certificate) return null;
    const feedback = await this.prisma.learnerCourseFeedback.findUnique({
      where: { courseId_learnerId: { courseId, learnerId } },
      select: { learnerId: true },
    });
    return { ...certificate, feedbackSubmitted: feedback !== null };
  }

  withIssuanceSession(
    scope: CertificationScope,
    decide: EvaluateCourseCertification,
  ): Promise<void> {
    return this.prisma.$transaction(
      async (tx) => {
        const session = await lockCertificationSession(tx, scope);
        if (session) await decide(session);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async saveFeedback(
    { courseId, learnerId }: CertificationScope,
    { rating, comment }: CourseFeedbackInput,
  ): Promise<boolean> {
    const scope = { courseId, learnerId };
    const feedback = { rating, comment: comment ?? null };
    return this.prisma.$transaction(async (tx) => {
      const [enrollment] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM enrollments
        WHERE courseId = ${courseId} AND userId = ${learnerId}
        FOR UPDATE
      `;
      if (!enrollment) return false;
      await tx.learnerCourseFeedback.upsert({
        where: { courseId_learnerId: scope },
        create: { ...scope, ...feedback },
        update: feedback,
      });
      return true;
    });
  }
}
