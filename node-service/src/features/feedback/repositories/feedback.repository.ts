import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import type { CertificationScope } from '../../assessments/interfaces/course-certification.repository.interface';
import {
  PUBLIC_FEEDBACK_PUBLICATIONS,
  type AdminFeedbackRecord,
  type CourseFeedbackInput,
  type CourseRating,
  type CourseRatingSummary,
  type FeedbackPage,
  type FeedbackPageWindow,
  type IFeedbackRepository,
  type PublicCourseFeedback,
  type PublicFeedbackRecord,
} from '../interfaces/feedback.repository.interface';

const publicCourseFilter = {
  status: 'PUBLISHED',
  isActive: true,
  deletedAt: null,
} satisfies Prisma.CourseWhereInput;

const graduateFeedbackSource = Prisma.sql`
  FROM learner_course_feedback AS feedback
  INNER JOIN enrollments AS enrollment
    ON enrollment.courseId = feedback.courseId
    AND enrollment.userId = feedback.learnerId
  INNER JOIN course_certificates AS certificate
    ON certificate.enrollmentId = enrollment.id
`;

const adminFeedbackSelect = {
  learnerId: true,
  rating: true,
  comment: true,
  publication: true,
  isHidden: true,
  submittedAt: true,
} satisfies Prisma.LearnerCourseFeedbackSelect;

const snapshot = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

interface RatingRow {
  averageRating: Prisma.Decimal | null;
  ratingCount: bigint;
}

function toCourseRating(row?: RatingRow): CourseRating {
  return {
    averageRating:
      row?.averageRating == null ? null : Number(row.averageRating),
    ratingCount: Number(row?.ratingCount ?? 0),
  };
}

@Injectable()
export class FeedbackRepository implements IFeedbackRepository {
  constructor(private readonly prisma: PrismaService) {}

  async saveFeedback(
    { courseId, learnerId }: CertificationScope,
    { rating, comment, publication }: CourseFeedbackInput,
  ): Promise<boolean> {
    const scope = { courseId, learnerId };
    const feedback = {
      rating,
      comment: comment ?? null,
      publication: publication ?? 'PRIVATE',
    } as const;

    return this.prisma.$transaction(async (tx) => {
      const [enrollment] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM enrollments
        WHERE courseId = ${courseId} AND userId = ${learnerId}
        FOR UPDATE
      `;
      if (!enrollment) return false;

      const certificate = await tx.courseCertificate.findUnique({
        where: { enrollmentId: enrollment.id },
        select: { id: true },
      });
      if (!certificate) return false;

      await tx.learnerCourseFeedback.upsert({
        where: { courseId_learnerId: scope },
        create: { ...scope, ...feedback },
        update: feedback,
      });
      return true;
    });
  }

  findPublicFeedback(
    slug: string,
    { offset, limit }: FeedbackPageWindow,
  ): Promise<PublicCourseFeedback | null> {
    return this.prisma.$transaction(async (tx) => {
      const course = await tx.course.findFirst({
        where: { ...publicCourseFilter, slug },
        select: { id: true },
      });
      if (!course) return null;

      const publicScope = Prisma.sql`
        feedback.courseId = ${course.id} AND feedback.isHidden = FALSE
      `;
      const published = Prisma.sql`
        feedback.publication IN (${Prisma.join(PUBLIC_FEEDBACK_PUBLICATIONS)})
      `;
      const [summary] = await tx.$queryRaw<
        (RatingRow & { publishedCount: bigint })[]
      >`
        SELECT AVG(feedback.rating) AS averageRating, COUNT(*) AS ratingCount,
          COUNT(CASE WHEN ${published} THEN 1 END) AS publishedCount
        ${graduateFeedbackSource}
        WHERE ${publicScope}
      `;
      const total = Number(summary.publishedCount);
      const entries =
        offset < total
          ? await tx.$queryRaw<PublicFeedbackRecord[]>`
              SELECT feedback.rating, feedback.comment, feedback.publication,
                feedback.submittedAt, reviewer.fullName AS reviewerDisplayName
              ${graduateFeedbackSource}
              LEFT JOIN users AS reviewer ON reviewer.id = feedback.learnerId
                AND feedback.publication = 'IDENTIFIED'
              WHERE ${publicScope} AND ${published}
              ORDER BY feedback.submittedAt DESC, feedback.learnerId ASC
              LIMIT ${limit} OFFSET ${offset}
            `
          : [];
      return { ...toCourseRating(summary), total, entries };
    }, snapshot);
  }

  findPublicRatings(courseIds: string[]): Promise<CourseRatingSummary[]> {
    return this.prisma.$transaction(async (tx) => {
      const courses = await tx.course.findMany({
        where: { ...publicCourseFilter, id: { in: courseIds } },
        select: { id: true },
      });
      if (courses.length === 0) return [];

      const ids = courses.map(({ id }) => id);
      const rows = await tx.$queryRaw<(RatingRow & { courseId: string })[]>`
        SELECT feedback.courseId, AVG(feedback.rating) AS averageRating,
          COUNT(*) AS ratingCount
        ${graduateFeedbackSource}
        WHERE feedback.courseId IN (${Prisma.join(ids)})
          AND feedback.isHidden = FALSE
        GROUP BY feedback.courseId
      `;
      const ratings = new Map(rows.map((row) => [row.courseId, row]));
      return ids.map((courseId) => ({
        courseId,
        ...toCourseRating(ratings.get(courseId)),
      }));
    }, snapshot);
  }

  findAdminFeedback(
    courseId: string,
    { offset, limit }: FeedbackPageWindow,
  ): Promise<FeedbackPage<AdminFeedbackRecord> | null> {
    return this.prisma.$transaction(async (tx) => {
      const course = await tx.course.findUnique({
        where: { id: courseId },
        select: { id: true },
      });
      if (!course) return null;

      const where = { courseId };
      const total = await tx.learnerCourseFeedback.count({ where });
      const entries =
        offset < total
          ? await tx.learnerCourseFeedback.findMany({
              where,
              select: adminFeedbackSelect,
              orderBy: [{ submittedAt: 'desc' }, { learnerId: 'asc' }],
              skip: offset,
              take: limit,
            })
          : [];
      return { entries, total };
    }, snapshot);
  }

  async setVisibility(
    scope: CertificationScope,
    isHidden: boolean,
  ): Promise<boolean> {
    try {
      await this.prisma.learnerCourseFeedback.update({
        where: { courseId_learnerId: scope },
        data: { isHidden },
        select: { learnerId: true },
      });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return false;
      }
      throw error;
    }
  }
}
