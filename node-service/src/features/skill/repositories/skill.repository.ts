import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import {
  CreateSkillInput,
  DetachSkillFromQuestionInput,
  DetachSkillFromQuestionResult,
  UpdateSkillInput,
} from '../interfaces/skill.interfaces';
import { SkillUncheckedUpdateInput } from 'generated/prisma/models';

const skillWithItsInclude = {
  course: true,
  lessons: {
    where: {
      isActive: true,
      deletedAt: null,
    },
  },
  assessmentQuestions: {
    where: {
      isActive: true,
      deletedAt: null,
    },
  },
} satisfies Prisma.SkillInclude;

export type SkillDetails = Prisma.SkillGetPayload<{
  include: typeof skillWithItsInclude;
}>;

export type createDetachFromLessonSession = ReturnType<
  SkillRepository['createDetachFromLessonSession']
>;

@Injectable()
export class SkillRepository {
  constructor(private readonly prisma: PrismaService) {}

  private handleAliases(
    aliases: UpdateSkillInput['aliases'],
  ): Pick<SkillUncheckedUpdateInput, 'aliases'> {
    if (aliases === undefined) {
      return {};
    }

    return {
      aliases: aliases === null ? Prisma.DbNull : aliases,
    };
  }

  async createSkill(input: CreateSkillInput): Promise<Prisma.SkillModel> {
    const { aliases, embeddings, ...fields } = input;

    const data = {
      ...fields,
      embedding: {
        canonicalNameVector: embeddings.canonicalNameVector,
        descriptionVector: embeddings.descriptionVector,
        aliasVectors: embeddings.aliasVectors,
      },
      ...this.handleAliases(aliases),
    } satisfies Prisma.SkillUncheckedCreateInput;

    return this.prisma.skill.create({ data });
  }

  async getSkillById(
    id: string,
    courseId: string,
  ): Promise<Prisma.SkillModel | null> {
    return this.prisma.skill.findFirst({
      where: { id, courseId, isActive: true, deletedAt: null },
    });
  }

  async getSkillByName(
    canonicalName: string,
    courseId: string,
  ): Promise<Prisma.SkillModel | null> {
    return this.prisma.skill.findFirst({
      where: { canonicalName, courseId, isActive: true, deletedAt: null },
    });
  }

  async updateSkill(
    id: string,
    courseId: string,
    expectedVersion: number,
    input: UpdateSkillInput,
  ): Promise<Prisma.SkillModel | null> {
    const { aliases, embeddings, ...fields } = input;

    const data: SkillUncheckedUpdateInput = {
      ...fields,
      ...this.handleAliases(aliases),
      ...(embeddings !== undefined
        ? {
            embedding: {
              canonicalNameVector: embeddings.canonicalNameVector,
              descriptionVector: embeddings.descriptionVector,
              aliasVectors: embeddings.aliasVectors,
            },
          }
        : {}),
      version: { increment: 1 },
    };

    try {
      return await this.prisma.skill.update({
        where: {
          id,
          courseId,
          version: expectedVersion,
          isActive: true,
          deletedAt: null,
        },
        data,
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        // The version changed, or the skill became unavailable.
        return null;
      }

      throw error;
    }
  }

  async softDeleteSkill(
    id: string,
    expectedVersion: number,
  ): Promise<Prisma.SkillModel | null> {
    return this.prisma.skill.update({
      where: { id, isActive: true, deletedAt: null, version: expectedVersion },
      data: {
        isActive: false,
        deletedAt: new Date(),
        version: { increment: 1 },
      },
    });
  }

  async checkSkillByIds(ids: string[]): Promise<number> {
    const count = await this.prisma.skill.count({
      where: {
        id: { in: ids },
        isActive: true,
        deletedAt: null,
      },
    });
    return count;
  }

  async getSkillsByCourseId(courseId: string): Promise<Prisma.SkillModel[]> {
    return this.prisma.skill.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        courseId,
      },
    });
  }

  async getSkillDetails(
    skillId: string,
    courseId: string,
  ): Promise<SkillDetails | null> {
    return this.prisma.skill.findUnique({
      where: { id: skillId, deletedAt: null, isActive: true, courseId },
      include: skillWithItsInclude,
    });
  }

  async getSkillsByCourseIdPagination(
    courseId: string,
    take: number,
    skip: number,
  ): Promise<Prisma.SkillModel[]> {
    return this.prisma.skill.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        courseId,
      },
      take,
      skip,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async connectSkillToLesson(
    lessonId: string,
    skillId: string,
  ): Promise<Prisma.SkillModel> {
    return this.prisma.skill.update({
      where: {
        id: skillId,
        isActive: true,
        deletedAt: null,
      },
      data: {
        lessons: {
          connect: {
            id: lessonId,
          },
        },
        version: { increment: 1 },
      },
    });
  }

  async connectSkillToQuestion(
    skillId: string,
    questionId: string,
  ): Promise<Prisma.SkillModel> {
    return this.prisma.skill.update({
      where: { id: skillId, deletedAt: null, isActive: true },
      data: {
        assessmentQuestions: {
          connect: {
            id: questionId,
          },
        },
        version: { increment: 1 },
      },
    });
  }

  async existInQuestion(skillId: string, questionId: string): Promise<boolean> {
    const exists = await this.prisma.skill.count({
      where: {
        id: skillId,
        deletedAt: null,
        isActive: true,
        assessmentQuestions: {
          some: {
            id: questionId,
          },
        },
      },
    });

    return exists === 1;
  }

  async detachFromQuestion(
    input: DetachSkillFromQuestionInput,
  ): Promise<DetachSkillFromQuestionResult> {
    return this.prisma.$transaction(
      async (tx): Promise<DetachSkillFromQuestionResult> => {
        const lockedQuestion = await tx.$queryRaw<{ id: string }[]>`
        SELECT id
        FROM assessment_questions
        WHERE id = ${input.questionId}
          AND assessmentId = ${input.assessmentId}
          AND isActive = true
          AND deletedAt Is NULL
        FOR UPDATE
        `;

        if (lockedQuestion.length === 0) {
          return 'QUESTION_NOT_FOUND';
        }

        const attachedSkills = await tx.skill.findMany({
          where: {
            courseId: input.courseId,
            deletedAt: null,
            isActive: true,
            assessmentQuestions: {
              some: {
                id: input.questionId,
              },
            },
          },
          select: {
            id: true,
          },
        });

        const isAttached = attachedSkills.some(
          (skill) => skill.id === input.skillId,
        );

        if (!isAttached) {
          return 'SKILL_NOT_ATTACHED';
        }

        if (attachedSkills.length <= input.minimumRemainingSkills) {
          return 'MINIMUM_SKILLS_REACHED';
        }

        await tx.skill.update({
          where: {
            id: input.skillId,
            isActive: true,
            deletedAt: null,
          },
          data: {
            assessmentQuestions: {
              disconnect: {
                id: input.questionId,
              },
            },
          },
          select: {
            id: true,
          },
        });

        return 'DETACHED';
      },

      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }

  async withDetachFromLessonSession<T>(
    courseId: string,
    lessonId: string,
    skillId: string,
    work: (session: createDetachFromLessonSession) => Promise<T>,
  ) {
    return this.prisma.$transaction(
      (tx) =>
        work(
          this.createDetachFromLessonSession(courseId, lessonId, skillId, tx),
        ),
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5_000,
        timeout: 10_000,
      },
    );
  }

  private createDetachFromLessonSession(
    courseId: string,
    lessonId: string,
    skillId: string,
    tx: Prisma.TransactionClient,
  ) {
    return {
      findAttachmentForUpdate: async () => {
        const [skill] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id 
        FROM skills 
        WHERE id = ${skillId} AND course_id = ${courseId}
         FOR UPDATE
        `;
        if (!skill) return null;

        return tx.skill.findFirst({
          where: {
            id: skill.id,
            lessons: {
              some: {
                id: lessonId,
              },
            },
          },
          select: { id: true },
        });
      },

      detach: async (): Promise<void> => {
        await tx.skill.update({
          where: { id: skillId, courseId },
          data: {
            lessons: { disconnect: { id: lessonId } },
            version: { increment: 1 },
          },
          select: { id: true },
        });
      },
    };
  }
}
