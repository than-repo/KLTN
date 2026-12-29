import { PrismaService } from 'src/core/database/prisma.service';
import {
  Assessment,
  AssessmentDraftChangedError,
  AssessmentPublishSession,
  AssessmentPublishValidationRecord,
  AssessmentType,
  CreateAssessmentInput,
  IAssessmentRepository,
  InvalidAfterLessonError,
  OrderAssessmentInput,
  UpdateAssessmentInput,
  UpdateBlueprintInput,
  UpdatePublishedAssessmentInput,
  WhereAssessmentInput,
} from '../interfaces/assessment.repository.interface';
import { AssessmentMapper } from '../mappers/assessment.mapper';
import { AssessmentStatus, Prisma } from 'generated/prisma/client';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AssessmentRepository
  implements IAssessmentRepository, AssessmentPublishSession
{
  constructor(private readonly prisma: PrismaService) {}

  async updateBlueprint(
    assessmentId: string,
    input: UpdateBlueprintInput,
    questionNumber: number,
  ): Promise<Assessment> {
    const update = await this.prisma.assessment.update({
      where: {
        id: assessmentId,
        isActive: true,
        deletedAt: null,
        type: AssessmentType.QUIZ,
      },
      data: {
        easyQuestionCount: input.easyQuestionCount,
        mediumQuestionCount: input.mediumQuestionCount,
        hardQuestionCount: input.hardQuestionCount,
        totalPoints: questionNumber,
      },
    });

    return AssessmentMapper.toAssessment(update);
  }
  findForUpdate(): Promise<AssessmentPublishValidationRecord | null> {
    throw new Error('Method not implemented.');
  }
  publish(_totalPoints: number): Promise<boolean> {
    throw new Error('Method not implemented.');
  }
  findAssessment(): Promise<Assessment | null> {
    throw new Error('Method not implemented.');
  }
  async withPublishSession<T>(
    courseId: string,
    assessmentId: string,
    work: (session: AssessmentPublishSession) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        const session: AssessmentPublishSession = {
          findForUpdate: async () => {
            const rows = await tx.$queryRaw<{ id: string }[]>`
            SELECT id
            FROM assessments
            WHERE id = ${assessmentId}
              AND courseId = ${courseId}
            FOR UPDATE
          `;

            if (rows.length === 0) {
              return null;
            }

            const assessment = await tx.assessment.findUnique({
              where: { id: assessmentId },
              select: {
                id: true,
                courseId: true,
                type: true,
                status: true,
                isActive: true,
                deletedAt: true,
                passingScore: true,
                afterLessonId: true,
                easyQuestionCount: true,
                mediumQuestionCount: true,
                hardQuestionCount: true,
                totalPoints: true,

                questions: {
                  where: {
                    isActive: true,
                    deletedAt: null,
                  },
                  select: {
                    id: true,
                    type: true,
                    points: true,
                    answers: {
                      take: 1,
                      select: {
                        correctOptionAnswer: true,
                        correctTextAnswer: true,
                        wrongAnswers: true,
                      },
                    },
                  },
                },
              },
            });

            if (!assessment) {
              return null;
            }

            return {
              ...assessment,
              questions: assessment.questions.map(
                ({ answers, ...question }) => ({
                  ...question,
                  answer: answers[0] ?? null,
                }),
              ),
            };
          },

          publish: async (totalPoints) => {
            const result = await tx.assessment.updateMany({
              where: {
                id: assessmentId,
                courseId,
              },
              data: {
                totalPoints,
                status: AssessmentStatus.PUBLISHED,
              },
            });

            return result.count === 1;
          },

          findAssessment: async () => {
            const assessment = await tx.assessment.findFirst({
              where: {
                id: assessmentId,
                courseId,
              },
            });

            return assessment
              ? AssessmentMapper.toAssessment(assessment)
              : null;
          },
        };

        return await work(session);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5_000,
        timeout: 10_000,
      },
    );
  }

  async createDraftAssessment(
    input: CreateAssessmentInput,
  ): Promise<Assessment> {
    const assessment = await this.withValidAfterLesson(
      input.afterLesson,
      input.courseId,
      (tx) =>
        tx.assessment.create({
          data: {
            courseId: input.courseId,

            title: input.title,
            description: input.description,
            type: input.type,
            isCertificateQuiz: input.isCertificateQuiz,
            status: input.status,
            order: input.order,

            totalPoints: input.totalPoints,
            passingScore: input.passingScore,

            maxAttempts: input.maxAttempts,
            timeLimitMinutes: input.timeLimitMinutes,

            availableFrom: input.availableFrom,
            availableUntil: input.availableUntil,

            isActive: input.isActive,
            afterLessonId: input.afterLesson,
          },
        }),
    );

    return AssessmentMapper.toAssessment(assessment);
  }

  async getNextOrder(courseId: string): Promise<number> {
    const result = await this.prisma.assessment.aggregate({
      where: { isActive: true, deletedAt: null, courseId },
      _max: { order: true },
    });

    return result._max.order !== null ? result._max.order + 1 : 0;
  }

  async findAssessmentById(assessmentId: string): Promise<Assessment | null> {
    const assessment = await this.prisma.assessment.findFirst({
      where: {
        id: assessmentId,
        isActive: true,
        deletedAt: null,
      },
    });

    return assessment ? AssessmentMapper.toAssessment(assessment) : null;
  }

  async updateDraftAssessment(
    assessmentId: string,
    input: UpdateAssessmentInput,
    courseId?: string,
  ): Promise<Assessment> {
    const { afterLesson, ...fields } = input;
    const assessment = await this.withValidAfterLesson(
      afterLesson,
      courseId,
      async (tx) => {
        if (fields.isCertificateQuiz !== undefined) {
          const drafts = await tx.$queryRaw<{ id: string }[]>`
            SELECT id
            FROM assessments
            WHERE id = ${assessmentId}
              AND status = ${AssessmentStatus.DRAFT}
              AND deletedAt IS NULL
            FOR UPDATE
          `;
          if (drafts.length === 0) {
            throw new AssessmentDraftChangedError();
          }
        }

        return tx.assessment.update({
          where: { id: assessmentId, courseId },
          data: { ...fields, afterLessonId: afterLesson },
        });
      },
    );

    return AssessmentMapper.toAssessment(assessment);
  }

  async updatePublishAssessment(
    assessmentId: string,
    input: UpdatePublishedAssessmentInput,
    courseId?: string,
  ): Promise<Assessment> {
    const assessment = await this.withValidAfterLesson(
      input.afterLesson,
      courseId,
      (tx) =>
        tx.assessment.update({
          where: { id: assessmentId, courseId },
          data: {
            afterLessonId: input.afterLesson,
            maxAttempts: input.maxAttempts,
            timeLimitMinutes: input.timeLimitMinutes,

            availableFrom: input.availableFrom,
            availableUntil: input.availableUntil,

            reviewTiming: input.assessmentReviewTiming,
            reviewContent: input.assessmentReviewContent,

            isActive: input.isActive,
          },
        }),
    );

    return AssessmentMapper.toAssessment(assessment);
  }

  private async withValidAfterLesson<T>(
    lessonId: string | null | undefined,
    courseId: string | undefined,
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      if (lessonId !== undefined && lessonId !== null) {
        if (courseId === undefined) {
          throw new InvalidAfterLessonError();
        }

        // Lock both records so neither can be hidden or deleted during the write.
        const lessons = await tx.$queryRaw<{ id: string }[]>`
          SELECT lesson.id
          FROM lessons AS lesson
          INNER JOIN course_sections AS section ON section.id = lesson.sectionId
          WHERE lesson.id = ${lessonId}
            AND lesson.isActive = true
            AND lesson.deletedAt IS NULL
            AND section.courseId = ${courseId}
            AND section.isActive = true
            AND section.deletedAt IS NULL
          FOR UPDATE
        `;

        if (lessons.length === 0) {
          throw new InvalidAfterLessonError();
        }
      }

      return write(tx);
    });
  }

  async softDeleteAssessment(assessmentId: string): Promise<boolean> {
    const assessments = await this.prisma.assessment.updateMany({
      where: { id: assessmentId },
      data: { deletedAt: new Date() },
    });

    return assessments.count > 0;
  }

  async findMany(
    where: WhereAssessmentInput,
    orderBy: OrderAssessmentInput,
    skip: number,
    take: number,
  ): Promise<Assessment[]> {
    const assessments = await this.prisma.assessment.findMany({
      where: this.buildWhere(where),
      orderBy: this.buildOrder(orderBy),
      take,
      skip,
    });
    return assessments.map((assessment) =>
      AssessmentMapper.toAssessment(assessment),
    );
  }
  async count(where: WhereAssessmentInput): Promise<number> {
    return this.prisma.assessment.count({
      where: this.buildWhere(where),
    });
  }
  private buildWhere(where: WhereAssessmentInput): Prisma.AssessmentWhereInput {
    const wherePrisma: Prisma.AssessmentWhereInput = {};

    const {
      id,
      ids,
      courseId,
      courseIds,
      type,
      types,
      status,
      statuses,
      isActive,
      includeDeleted,
      search,
      availableFromGte,
      availableUntilLte,
      createdAtGte,
      updatedAtGte,
    } = where;

    if (id) wherePrisma.id = id;
    if (ids) wherePrisma.id = { in: ids };

    if (courseId) wherePrisma.courseId = courseId;
    if (courseIds) wherePrisma.courseId = { in: courseIds };

    if (type) wherePrisma.type = type;
    if (types) wherePrisma.type = { in: types };

    if (status) wherePrisma.status = status;
    if (statuses) wherePrisma.status = { in: statuses };

    if (isActive !== undefined) {
      wherePrisma.isActive = isActive;
    }

    if (includeDeleted !== true) {
      wherePrisma.deletedAt = null;
    }

    if (search) {
      wherePrisma.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    if (availableFromGte) {
      wherePrisma.availableFrom = { gte: availableFromGte };
    }

    if (availableUntilLte) {
      wherePrisma.availableUntil = { lte: availableUntilLte };
    }

    if (createdAtGte) {
      wherePrisma.createdAt = { gte: createdAtGte };
    }

    if (updatedAtGte) {
      wherePrisma.updatedAt = { gte: updatedAtGte };
    }

    return wherePrisma;
  }
  private buildOrder(
    orderBy: OrderAssessmentInput,
  ): Prisma.AssessmentOrderByWithAggregationInput {
    const orderByPrisma: Prisma.AssessmentOrderByWithAggregationInput = {};

    const field = orderBy.field;
    const dir = orderBy.direction;
    orderByPrisma[field] = dir;
    return orderByPrisma;
  }
}
