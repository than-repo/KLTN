import { Injectable } from '@nestjs/common';
import { Prisma, type Enrollment } from 'generated/prisma/client';
import {
  CourseStatus,
  EnrollmentStatus,
  PaymentStatus,
} from 'generated/prisma/enums';
import { PrismaService } from 'src/core/database/prisma.service';
import { courseLessonCompletionQuery } from '../../learning/repositories/course-lesson-completion.query';
import type {
  CountMyEnrollmentsParams,
  EnrollableCourseModel,
  EnrollmentModel,
  EnrollLearnerInput,
  FindMyEnrollmentsParams,
  IEnrollmentRepository,
  PaymentModel,
  ActivateEnrollmentByPaymentInput,
} from '../interfaces/enrollment.repository.interface';

const enrollmentInclude = {
  certificate: { select: { id: true } },
  course: {
    select: {
      id: true,
      certificateEnabled: true,
      title: true,
      slug: true,
      shortDescription: true,
      thumbnailUrl: true,
      level: true,
      price: true,
    },
  },
  payment: {
    select: {
      id: true,
      amount: true,
      currency: true,
      paymentMethod: true,
      status: true,
      createdAt: true,
    },
  },
} satisfies Prisma.EnrollmentInclude;

type PrismaEnrollmentWithDetails = Prisma.EnrollmentGetPayload<{
  include: typeof enrollmentInclude;
}>;

@Injectable()
export class EnrollmentRepository implements IEnrollmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findEnrollableCourseById(
    courseId: string,
  ): Promise<EnrollableCourseModel | null> {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        status: CourseStatus.PUBLISHED,
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        price: true,
      },
    });

    if (!course) {
      return null;
    }

    return {
      id: course.id,
      price: course.price?.toNumber() ?? null,
    };
  }

  async enrollLearner(input: EnrollLearnerInput): Promise<EnrollmentModel> {
    try {
      const enrollment = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: input.userId,
              courseId: input.courseId,
            },
          },
          include: enrollmentInclude,
        });

        if (existing && this.isCurrentEnrollment(existing)) {
          return existing;
        }

        if (existing) {
          return this.reactivateEnrollment(tx, existing, input);
        }

        return this.createEnrollment(tx, input);
      });

      return this.toEnrollmentModel(enrollment);
    } catch (error) {
      if (this.isUniqueEnrollmentConflict(error)) {
        const enrollment = await this.findByUserAndCourse(
          input.userId,
          input.courseId,
        );

        if (enrollment) {
          return enrollment;
        }
      }

      throw error;
    }
  }

  async activateByPaidPayment(
    input: ActivateEnrollmentByPaymentInput,
  ): Promise<EnrollmentModel> {
    try {
      const enrollment = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: input.userId,
              courseId: input.courseId,
            },
          },
          include: enrollmentInclude,
        });

        const now = new Date();

        if (!existing) {
          return tx.enrollment.create({
            data: {
              userId: input.userId,
              courseId: input.courseId,
              paymentId: input.paymentId,
              status: EnrollmentStatus.ACTIVE,
              enrolledAt: now,
              isActive: true,
            },
            include: enrollmentInclude,
          });
        }

        if (this.isCurrentEnrollment(existing)) {
          return tx.enrollment.update({
            where: {
              id: existing.id,
            },
            data: {
              paymentId: input.paymentId,
            },
            include: enrollmentInclude,
          });
        }

        return tx.enrollment.update({
          where: {
            id: existing.id,
          },
          data: {
            status: EnrollmentStatus.ACTIVE,
            paymentId: input.paymentId,
            isActive: true,
            deletedAt: null,
            completedAt: null,
            enrolledAt: existing.enrolledAt ?? now,
          },
          include: enrollmentInclude,
        });
      });

      return this.toEnrollmentModel(enrollment);
    } catch (error) {
      if (this.isUniqueEnrollmentConflict(error)) {
        const enrollment = await this.findByUserAndCourse(
          input.userId,
          input.courseId,
        );

        if (enrollment) {
          return enrollment;
        }
      }

      throw error;
    }
  }

  async findByUserAndCourse(
    userId: string,
    courseId: string,
  ): Promise<EnrollmentModel | null> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
      include: enrollmentInclude,
    });

    return enrollment ? this.toEnrollmentModel(enrollment) : null;
  }

  async findManyByUser(
    params: FindMyEnrollmentsParams,
  ): Promise<EnrollmentModel[]> {
    const orderBy = this.myEnrollmentsOrderBy(params);
    const calculateBeforePaging =
      Boolean(params.progress) || params.sortField === 'progressPercentage';
    const candidates = this.myEnrollmentCandidates(params);
    const pagination = Prisma.sql`LIMIT ${params.limit} OFFSET ${params.offset}`;
    const scope = calculateBeforePaging
      ? candidates
      : Prisma.sql`${candidates} ${orderBy} ${pagination}`;

    const page = await this.prisma.$queryRaw<
      { enrollmentId: string; progressPercentage: number }[]
    >(Prisma.sql`
      ${this.myEnrollmentProgress(scope)}
      SELECT enrollmentId, progressPercentage FROM enrollment_progress
      ${this.myEnrollmentProgressFilter(params.progress)}
      ${orderBy}
      ${calculateBeforePaging ? pagination : Prisma.empty}
    `);
    if (page.length === 0) return [];

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        ...this.buildVisibleEnrollmentWhere(params.userId),
        id: { in: page.map(({ enrollmentId }) => enrollmentId) },
      },
      include: enrollmentInclude,
    });

    const enrollmentsById = new Map(
      enrollments.map((enrollment) => [enrollment.id, enrollment]),
    );
    return page.flatMap(({ enrollmentId, progressPercentage }) => {
      const enrollment = enrollmentsById.get(enrollmentId);
      return enrollment
        ? [
            {
              ...this.toEnrollmentModel(enrollment),
              progressPercentage: Number(progressPercentage),
            },
          ]
        : [];
    });
  }

  async countByUser(params: CountMyEnrollmentsParams): Promise<number> {
    const candidates = this.myEnrollmentCandidates(params);
    const query = params.progress
      ? Prisma.sql`
          ${this.myEnrollmentProgress(candidates)}
          SELECT COUNT(*) AS total FROM enrollment_progress
          ${this.myEnrollmentProgressFilter(params.progress)}
        `
      : Prisma.sql`SELECT COUNT(*) AS total FROM (${candidates}) AS enrollments`;
    const [result] = await this.prisma.$queryRaw<{ total: bigint }[]>(query);
    return Number(result?.total ?? 0);
  }

  private async createEnrollment(
    tx: Prisma.TransactionClient,
    input: EnrollLearnerInput,
  ): Promise<PrismaEnrollmentWithDetails> {
    const now = new Date();
    const enrollment = await tx.enrollment.create({
      data: {
        userId: input.userId,
        courseId: input.courseId,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: now,
        isActive: true,
      },
      include: enrollmentInclude,
    });

    if (!input.payment) {
      return enrollment;
    }

    const payment = await tx.payment.create({
      data: {
        userId: input.userId,
        courseId: input.courseId,
        amount: input.payment.amount,
        currency: input.payment.currency,
        paymentMethod: input.payment.paymentMethod,
        status: PaymentStatus.PAID,
        provider: input.payment.provider,
      },
    });

    return tx.enrollment.update({
      where: {
        id: enrollment.id,
      },
      data: {
        paymentId: payment.id,
      },
      include: enrollmentInclude,
    });
  }

  private async reactivateEnrollment(
    tx: Prisma.TransactionClient,
    existing: Enrollment,
    input: EnrollLearnerInput,
  ): Promise<PrismaEnrollmentWithDetails> {
    const now = new Date();
    const claim = await tx.enrollment.updateMany({
      where: {
        id: existing.id,
        OR: [
          {
            status: {
              in: [EnrollmentStatus.CANCELLED, EnrollmentStatus.EXPIRED],
            },
          },
          {
            isActive: false,
          },
          {
            deletedAt: {
              not: null,
            },
          },
        ],
      },
      data: {
        status: EnrollmentStatus.ACTIVE,
        isActive: true,
        deletedAt: null,
        completedAt: null,
        enrolledAt: existing.enrolledAt ?? now,
        paymentId: null,
      },
    });

    if (claim.count === 0) {
      return tx.enrollment.findUniqueOrThrow({
        where: {
          id: existing.id,
        },
        include: enrollmentInclude,
      });
    }

    if (!input.payment) {
      return tx.enrollment.findUniqueOrThrow({
        where: {
          id: existing.id,
        },
        include: enrollmentInclude,
      });
    }

    const payment = await tx.payment.create({
      data: {
        userId: input.userId,
        courseId: input.courseId,
        amount: input.payment.amount,
        currency: input.payment.currency,
        paymentMethod: input.payment.paymentMethod,
        status: PaymentStatus.PAID,
        provider: input.payment.provider,
      },
    });

    return tx.enrollment.update({
      where: {
        id: existing.id,
      },
      data: {
        paymentId: payment.id,
      },
      include: enrollmentInclude,
    });
  }

  private buildVisibleEnrollmentWhere(
    userId: string,
  ): Prisma.EnrollmentWhereInput {
    return {
      userId,
      isActive: true,
      deletedAt: null,
    };
  }

  private myEnrollmentCandidates(params: CountMyEnrollmentsParams): Prisma.Sql {
    const search = params.search ? `%${params.search}%` : undefined;
    return Prisma.sql`
      SELECT e.id AS enrollmentId, e.userId AS learnerId, e.courseId,
        e.enrolledAt, c.title, certificate.id IS NOT NULL AS hasCertificate,
        CASE
          WHEN certificate.id IS NULL AND e.status IN ('ACTIVE', 'COMPLETED')
            AND c.status = 'PUBLISHED' AND c.isActive = TRUE AND c.deletedAt IS NULL
          THEN NULL
          ELSE e.progressPercentage
        END AS savedProgress
      FROM enrollments AS e
      JOIN courses AS c ON c.id = e.courseId
      LEFT JOIN course_certificates AS certificate ON certificate.enrollmentId = e.id
      WHERE e.userId = ${params.userId} AND e.isActive = TRUE AND e.deletedAt IS NULL
        ${params.status ? Prisma.sql`AND e.status = ${params.status}` : Prisma.empty}
        ${params.level ? Prisma.sql`AND c.level = ${params.level}` : Prisma.empty}
        ${search ? Prisma.sql`AND (c.title LIKE ${search} OR c.shortDescription LIKE ${search})` : Prisma.empty}
    `;
  }

  private myEnrollmentProgress(candidates: Prisma.Sql): Prisma.Sql {
    const liveEnrollments = Prisma.sql`
      SELECT enrollmentId, courseId, learnerId FROM candidates WHERE savedProgress IS NULL
    `;
    return Prisma.sql`
      WITH candidates AS (${candidates}),
      lesson_completion AS (${courseLessonCompletionQuery(liveEnrollments)}),
      lesson_totals AS (
        SELECT enrollmentId, COUNT(*) AS totalLessons, SUM(isComplete) AS completedLessons
        FROM lesson_completion GROUP BY enrollmentId
      ),
      enrollment_progress AS (
        SELECT candidates.*,
          COALESCE(savedProgress, 100e0 * completedLessons / NULLIF(totalLessons, 0), 0)
            AS progressPercentage
        FROM candidates LEFT JOIN lesson_totals USING (enrollmentId)
      )
    `;
  }

  private myEnrollmentProgressFilter(
    progress: CountMyEnrollmentsParams['progress'],
  ): Prisma.Sql {
    switch (progress) {
      case 'not-started':
        return Prisma.sql`WHERE progressPercentage = 0 AND hasCertificate = FALSE`;
      case 'in-progress':
        return Prisma.sql`WHERE progressPercentage > 0 AND progressPercentage < 100 AND hasCertificate = FALSE`;
      case 'completed':
        return Prisma.sql`WHERE progressPercentage >= 100 OR hasCertificate = TRUE`;
      default:
        return Prisma.empty;
    }
  }

  private myEnrollmentsOrderBy(params: FindMyEnrollmentsParams): Prisma.Sql {
    const direction =
      params.sortDirection === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const column =
      params.sortField === 'progressPercentage'
        ? Prisma.sql`progressPercentage`
        : params.sortField === 'title'
          ? Prisma.sql`title`
          : Prisma.sql`enrolledAt`;
    return Prisma.sql`ORDER BY ${column} ${direction}, enrollmentId ASC`;
  }

  private isCurrentEnrollment(enrollment: Enrollment): boolean {
    return (
      enrollment.isActive &&
      enrollment.deletedAt === null &&
      (enrollment.status === EnrollmentStatus.ACTIVE ||
        enrollment.status === EnrollmentStatus.COMPLETED)
    );
  }

  private isUniqueEnrollmentConflict(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      return false;
    }

    const target = error.meta?.target;

    return (
      error.code === 'P2002' &&
      Array.isArray(target) &&
      target.includes('userId') &&
      target.includes('courseId')
    );
  }

  private toEnrollmentModel(
    enrollment: PrismaEnrollmentWithDetails,
  ): EnrollmentModel {
    return {
      id: enrollment.id,
      userId: enrollment.userId,
      courseId: enrollment.courseId,
      paymentId: enrollment.paymentId,
      status: enrollment.status,
      progressPercentage: enrollment.progressPercentage,
      enrolledAt: enrollment.enrolledAt,
      completedAt: enrollment.completedAt,
      hasCertificate: Boolean(enrollment.certificate),
      isActive: enrollment.isActive,
      createdAt: enrollment.createdAt,
      updatedAt: enrollment.updatedAt,
      deletedAt: enrollment.deletedAt,
      course: {
        id: enrollment.course.id,
        certificateEnabled: enrollment.course.certificateEnabled,
        title: enrollment.course.title,
        slug: enrollment.course.slug,
        shortDescription: enrollment.course.shortDescription,
        thumbnailUrl: enrollment.course.thumbnailUrl,
        level: enrollment.course.level,
        price: enrollment.course.price?.toNumber() ?? null,
      },
      payment: enrollment.payment
        ? this.toPaymentModel(enrollment.payment)
        : null,
    };
  }

  private toPaymentModel(payment: PaymentModel): PaymentModel {
    return {
      id: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      paymentMethod: payment.paymentMethod,
      status: payment.status,
      createdAt: payment.createdAt,
    };
  }
}
