// src/features/assessments/repositories/attempt.repository.ts

import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import {
  buildCertificationSession,
  lockCertificationSession,
} from './course-certification.repository';
import type { EvaluateCourseCertification } from '../interfaces/course-certification.repository.interface';

import {
  ActiveAttemptDetailRecord,
  AttemptResultRecord,
  CreateAttemptData,
  CreatedAttemptRecord,
  IAttemptRepository,
  LearnerAssessmentEntryRecord,
  LearnerAttemptSummaryRecord,
  LearnerCourseAssessmentListRecord,
  SaveAnswerAttemptContextRecord,
  SubmitProjectAttemptRecord,
  SubmitProjectWriteData,
  SubmitQuizAttemptAnswerRecord,
  SubmitQuizAttemptQuestionRecord,
  SubmitQuizAttemptRecord,
  AttemptFinalizationCallback,
  FinalizedAttemptRecord,
  AttemptWriteContext,
  SubmittedProjectRecord,
  CreateOrResumeSession,
  AttemptQuestionCandidate,
  SaveAttemptAnswerResult,
} from '../interfaces/attempt.repository.interface';
import { PrismaService } from 'src/core/database/prisma.service';
import {
  AssessmentAttemptStatus,
  EnrollmentStatus,
  ProjectSubmissionStatus,
} from 'generated/prisma/enums';
import { AssessmentQuestionType } from '../interfaces/assessment-questions.repository.interface';
import { AssessmentType } from '../interfaces/assessment.repository.interface';

@Injectable()
export class AttemptRepository implements IAttemptRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPublishedAssessmentsForLearnerCourse(
    courseId: string,
  ): Promise<LearnerCourseAssessmentListRecord[]> {
    const assessments = await this.prisma.assessment.findMany({
      where: {
        courseId,
        status: 'PUBLISHED',
        isActive: true,
        deletedAt: null,
      },
      orderBy: [
        {
          order: 'asc',
        },
        {
          createdAt: 'asc',
        },
      ],
      select: {
        id: true,
        courseId: true,
        afterLessonId: true,
        afterLesson: {
          select: {
            isActive: true,
            deletedAt: true,
            section: {
              select: { courseId: true, isActive: true, deletedAt: true },
            },
          },
        },

        title: true,
        description: true,
        type: true,
        isCertificateQuiz: true,

        order: true,
        totalPoints: true,
        passingScore: true,

        maxAttempts: true,
        timeLimitMinutes: true,

        availableFrom: true,
        availableUntil: true,
      },
    });

    return assessments.map(({ afterLessonId, afterLesson, ...assessment }) => ({
      ...assessment,
      afterLesson: afterLessonId,
      afterLessonContext: afterLesson,
    }));
  }

  /**
   *
   * Used by:
   * - getLearnerAssessment()
   * - createOrResumeAttempt()
   * - getAttemptHistory()
   *
   * Safety:
   * - Only finds assessment inside requested course.
   * - Does not load questions.
   * - Does not load answer keys.
   */
  async findAssessmentForLearnerEntry(
    courseId: string,
    assessmentId: string,
  ): Promise<LearnerAssessmentEntryRecord | null> {
    return this.prisma.assessment.findFirst({
      where: {
        id: assessmentId,
        courseId,
      },
      select: {
        id: true,
        courseId: true,

        title: true,
        description: true,
        type: true,
        isCertificateQuiz: true,
        status: true,

        totalPoints: true,
        passingScore: true,

        maxAttempts: true,
        timeLimitMinutes: true,

        availableFrom: true,
        availableUntil: true,

        isActive: true,
        deletedAt: true,
      },
    });
  }

  /**
   *
   * Used to compute:
   * - attemptsUsed
   * - attemptsRemaining
   * - latestAttempt
   * - canContinue
   * - canViewResult
   *
   * Safety:
   * - Does not return questions.
   * - Does not return learner answers.
   * - Does not return correct answers.
   */
  async findLearnerAttempts(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord[]> {
    return this.prisma.assessmentAttempt.findMany({
      where: {
        assessmentId,
        learnerId,
      },
      orderBy: {
        attemptNumber: 'asc',
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,
      },
    });
  }

  async findLearnerAttemptsPage(
    assessmentId: string,
    learnerId: string,
    skip: number,
    take: number,
  ): Promise<LearnerAttemptSummaryRecord[]> {
    return this.prisma.assessmentAttempt.findMany({
      where: {
        assessmentId,
        learnerId,
      },
      orderBy: {
        attemptNumber: 'asc',
      },
      skip,
      take,
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,
        attemptNumber: true,
        status: true,
        score: true,
        maxScore: true,
        passed: true,
        startedAt: true,
        submittedAt: true,
      },
    });
  }

  async findActiveAttempt(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord | null> {
    return this.prisma.assessmentAttempt.findFirst({
      where: {
        assessmentId,
        learnerId,
        status: AssessmentAttemptStatus.IN_PROGRESS,
      },
      orderBy: {
        attemptNumber: 'desc',
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,
      },
    });
  }

  async findLatestAttempt(
    assessmentId: string,
    learnerId: string,
  ): Promise<LearnerAttemptSummaryRecord | null> {
    return this.prisma.assessmentAttempt.findFirst({
      where: {
        assessmentId,
        learnerId,
      },
      orderBy: {
        attemptNumber: 'desc',
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,
      },
    });
  }

  async createAttempt(data: CreateAttemptData): Promise<CreatedAttemptRecord> {
    return this.prisma.assessmentAttempt.create({
      data: {
        assessmentId: data.assessmentId,
        learnerId: data.learnerId,
        attemptNumber: data.attemptNumber,
        status: data.status,
        score: data.score,
        maxScore: data.maxScore,
        passed: data.passed,
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,
      },
    });
  }

  async withCreateOrResumeSession<T>(
    scope: { courseId: string; assessmentId: string; learnerId: string },
    work: (session: CreateOrResumeSession) => Promise<T>,
  ): Promise<T | null> {
    const { courseId, learnerId } = scope;
    return this.prisma.$transaction(
      async (tx) => {
        const [enrollment] = await tx.$queryRaw<{ id: string }[]>`
       SELECT id
        FROM enrollments
        WHERE courseId = ${courseId}
          AND userId = ${learnerId}
          AND status = ${EnrollmentStatus.ACTIVE}
          AND isActive = true
          AND deletedAt IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM course_certificates c WHERE c.enrollmentId = enrollments.id
          )
        FOR UPDATE
      `;

        if (!enrollment) {
          return null;
        }
        return work(this.buildCreateOrResumeSession(tx, scope, enrollment.id));
      },
      {
        // Read attempts from the committed state after acquiring the enrollment lock.
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }

  private buildCreateOrResumeSession(
    tx: Prisma.TransactionClient,
    scope: { courseId: string; assessmentId: string; learnerId: string },
    enrollmentId: string,
  ): CreateOrResumeSession {
    const { courseId, assessmentId, learnerId } = scope;

    const attemptWhere: Prisma.AssessmentAttemptWhereInput = {
      assessmentId,
      learnerId,
      assessment: { courseId },
    };

    const activeSkillWhere: Prisma.SkillWhereInput = {
      courseId,
      isActive: true,
      deletedAt: null,
    };

    const candidateWhere: Prisma.AssessmentQuestionWhereInput = {
      assessmentId,
      assessment: { courseId },
      isActive: true,
      deletedAt: null,
      type: { not: AssessmentQuestionType.PROJECT },
      skills: { some: activeSkillWhere },
    };

    const findQuestionCandidates = async (
      unusedOnly: boolean,
    ): Promise<AttemptQuestionCandidate[]> => {
      const questions = await tx.assessmentQuestion.findMany({
        where: {
          ...candidateWhere,
          ...(unusedOnly
            ? { attemptQuestions: { none: { attempt: attemptWhere } } }
            : {}),
        },
        select: {
          id: true,
          points: true,
          skills: {
            where: activeSkillWhere,
            select: { difficulty: true },
          },
        },
      });

      return questions.map(({ id, points, skills }) => {
        const difficulties = new Set(
          skills.map(({ difficulty }) => difficulty),
        );

        const difficulty: AttemptQuestionCandidate['difficulty'] =
          difficulties.has('HARD')
            ? 'HARD'
            : difficulties.has('MEDIUM')
              ? 'MEDIUM'
              : 'EASY';

        return { id, difficulty, points };
      });
    };

    return {
      getCertificationProgress: () =>
        buildCertificationSession(tx, { courseId, learnerId }, enrollmentId),
      getAssessment: () =>
        tx.assessment.findFirst({
          where: { id: assessmentId, courseId },
          select: {
            id: true,
            courseId: true,
            title: true,
            description: true,
            type: true,
            isCertificateQuiz: true,
            status: true,
            totalPoints: true,
            passingScore: true,
            maxAttempts: true,
            timeLimitMinutes: true,
            availableFrom: true,
            availableUntil: true,
            isActive: true,
            deletedAt: true,
            easyQuestionCount: true,
            mediumQuestionCount: true,
            hardQuestionCount: true,
          },
        }),

      findInProgressAttempt: () =>
        tx.assessmentAttempt.findFirst({
          where: {
            ...attemptWhere,
            status: AssessmentAttemptStatus.IN_PROGRESS,
          },
          orderBy: { attemptNumber: 'desc' },
        }),

      findLatestAttemptNumber: async () => {
        const latest = await tx.assessmentAttempt.findFirst({
          where: attemptWhere,
          orderBy: { attemptNumber: 'desc' },
          select: { attemptNumber: true },
        });

        return latest?.attemptNumber ?? null;
      },

      findUnusedQuestions: () => findQuestionCandidates(true),
      findAllQuestions: () => findQuestionCandidates(false),

      createAttempt: async (
        { attemptNumber, questionIds, maxScore },
        assertCanInsert,
      ) => {
        if (questionIds.length > 0) {
          const eligibleCount = await tx.assessmentQuestion.count({
            where: {
              ...candidateWhere,
              id: { in: [...questionIds] },
            },
          });

          if (eligibleCount !== questionIds.length) {
            return null;
          }
        }
        assertCanInsert();

        return tx.assessmentAttempt.create({
          data: {
            assessmentId,
            learnerId,
            attemptNumber,
            questions: {
              create: questionIds.map((questionId, position) => ({
                questionId,
                position,
              })),
            },
            maxScore,
          },
        });
      },
    };
  }

  private questionSelect = {
    id: true,
    questionText: true,
    type: true,
    points: true,
    order: true,
    isActive: true,
    deletedAt: true,
    answers: {
      take: 1,
      select: {
        correctOptionAnswer: true,
        correctTextAnswer: true,
        wrongAnswers: true,
      },
    },
  } satisfies Prisma.AssessmentQuestionSelect;

  async findActiveAttemptDetail(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    learnerId: string,
  ): Promise<ActiveAttemptDetailRecord | null> {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: {
        id: attemptId,
        assessmentId,
        learnerId,
        assessment: {
          courseId,
        },
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,

        assessment: {
          select: {
            id: true,
            courseId: true,

            title: true,
            description: true,
            type: true,
            status: true,

            totalPoints: true,
            passingScore: true,
            timeLimitMinutes: true,

            availableFrom: true,
            availableUntil: true,

            isActive: true,
            deletedAt: true,
          },
        },
        questions: {
          orderBy: { position: 'asc' },
          select: {
            position: true,
            question: { select: this.questionSelect },
          },
        },

        answers: {
          select: {
            questionId: true,
            textAnswer: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!attempt) {
      return null;
    }

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      learnerId: attempt.learnerId,

      attemptNumber: attempt.attemptNumber,
      status: attempt.status,

      score: attempt.score,
      maxScore: attempt.maxScore,
      passed: attempt.passed,

      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,

      assessment: {
        id: attempt.assessment.id,
        courseId: attempt.assessment.courseId,

        title: attempt.assessment.title,
        description: attempt.assessment.description,
        type: attempt.assessment.type,
        status: attempt.assessment.status,

        totalPoints: attempt.assessment.totalPoints,
        passingScore: attempt.assessment.passingScore,
        timeLimitMinutes: attempt.assessment.timeLimitMinutes,

        availableFrom: attempt.assessment.availableFrom,
        availableUntil: attempt.assessment.availableUntil,

        isActive: attempt.assessment.isActive,
        deletedAt: attempt.assessment.deletedAt,
      },

      questions: attempt.questions.map(({ position, question }) => ({
        id: question.id,
        questionText: question.questionText,
        type: question.type,
        points: question.points,
        order: position,
        isActive: question.isActive,
        deletedAt: question.deletedAt,
        answer: question.answers[0] ?? null,
      })),

      savedAnswers: attempt.answers,
    };
  }

  async findSaveAnswerContext(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    questionId: string,
    learnerId: string,
  ): Promise<SaveAnswerAttemptContextRecord | null> {
    const [attempt, question] = await this.prisma.$transaction([
      this.prisma.assessmentAttempt.findFirst({
        where: {
          id: attemptId,
          assessmentId,
          learnerId,
          assessment: {
            courseId,
          },
        },
        select: {
          id: true,
          assessmentId: true,
          learnerId: true,

          status: true,
          startedAt: true,

          assessment: {
            select: {
              id: true,
              courseId: true,

              type: true,
              status: true,

              isActive: true,
              deletedAt: true,

              timeLimitMinutes: true,

              availableFrom: true,
              availableUntil: true,
            },
          },
        },
      }),

      this.prisma.assessmentQuestion.findFirst({
        where: {
          id: questionId,
          assessmentId,
        },
        select: {
          id: true,
          assessmentId: true,

          type: true,

          isActive: true,
          deletedAt: true,

          answers: {
            take: 1,
            select: {
              correctOptionAnswer: true,
              correctTextAnswer: true,
              wrongAnswers: true,
            },
          },
        },
      }),
    ]);

    if (!attempt) {
      return null;
    }

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      learnerId: attempt.learnerId,

      status: attempt.status,
      startedAt: attempt.startedAt,

      assessment: {
        id: attempt.assessment.id,
        courseId: attempt.assessment.courseId,

        type: attempt.assessment.type,
        status: attempt.assessment.status,

        isActive: attempt.assessment.isActive,
        deletedAt: attempt.assessment.deletedAt,

        timeLimitMinutes: attempt.assessment.timeLimitMinutes,

        availableFrom: attempt.assessment.availableFrom,
        availableUntil: attempt.assessment.availableUntil,
      },

      question: question
        ? {
            id: question.id,
            assessmentId: question.assessmentId,

            type: question.type,

            isActive: question.isActive,
            deletedAt: question.deletedAt,

            answer: question.answers[0] ?? null,
          }
        : null,
    };
  }

  async findExpiredAttemptIds(
    now: Date,
    afterId: string | null,
    limit: number,
  ): Promise<{ id: string }[]> {
    return this.prisma.$queryRaw<{ id: string }[]>`
      SELECT attempt.id FROM assessment_attempts AS attempt
      JOIN assessments AS assessment ON assessment.id = attempt.assessmentId
      WHERE attempt.status = ${AssessmentAttemptStatus.IN_PROGRESS}
        AND (
          (assessment.timeLimitMinutes IS NOT NULL
            AND TIMESTAMPADD(MINUTE, assessment.timeLimitMinutes, attempt.startedAt) <= ${now})
          OR assessment.availableUntil <= ${now}
        )
        AND (${afterId} IS NULL OR attempt.id > ${afterId})
      ORDER BY attempt.id ASC LIMIT ${limit}
    `;
  }

  private async loadWriteContext(
    tx: Prisma.TransactionClient,
    attemptId: string,
  ): Promise<AttemptWriteContext> {
    return tx.assessmentAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      select: {
        startedAt: true,
        assessment: {
          select: {
            timeLimitMinutes: true,
            availableFrom: true,
            availableUntil: true,
            status: true,
            isActive: true,
            deletedAt: true,
          },
        },
      },
    });
  }

  async upsertAttemptAnswer(
    params: {
      attemptId: string;
      questionId: string;
      textAnswer: string;
    },
    assertAllowed: (
      context: AttemptWriteContext,
      currentSavedAt: Date | null,
    ) => void,
  ): Promise<SaveAttemptAnswerResult> {
    return this.prisma.$transaction<SaveAttemptAnswerResult>(async (tx) => {
      const lockedAttempt = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM assessment_attempts
      WHERE id = ${params.attemptId}
        AND status = ${AssessmentAttemptStatus.IN_PROGRESS}
      FOR UPDATE
    `;

      if (lockedAttempt.length === 0) {
        return { kind: 'ATTEMPT_NOT_IN_PROGRESS' };
      }

      const attemptQuestionKey = {
        attemptId: params.attemptId,
        questionId: params.questionId,
      };

      const assignedQuestion = await tx.assessmentAttemptQuestion.findUnique({
        where: { attemptId_questionId: attemptQuestionKey },
        select: { questionId: true },
      });

      if (!assignedQuestion) {
        return { kind: 'QUESTION_NOT_ASSIGNED' };
      }

      const context = await this.loadWriteContext(tx, params.attemptId);
      const currentAnswer = await tx.assessmentAttemptAnswer.findUnique({
        where: { attemptId_questionId: attemptQuestionKey },
        select: { updatedAt: true },
      });

      assertAllowed(context, currentAnswer?.updatedAt ?? null);

      // Advance the version even when saves occur within the same millisecond
      // or the current timestamp is ahead of this application instance's clock.
      const savedAt = new Date(
        Math.max(Date.now(), (currentAnswer?.updatedAt.getTime() ?? -1) + 1),
      );

      const answer = await tx.assessmentAttemptAnswer.upsert({
        where: { attemptId_questionId: attemptQuestionKey },
        create: {
          attemptId: params.attemptId,
          questionId: params.questionId,
          textAnswer: params.textAnswer,
          updatedAt: savedAt,
          answerSnapshot: null,
          isCorrect: null,
          pointsEarned: null,
        },
        update: {
          textAnswer: params.textAnswer,
          updatedAt: savedAt,
          isCorrect: null,
          pointsEarned: null,
        },
        select: {
          attemptId: true,
          questionId: true,
          textAnswer: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return { kind: 'SAVED', answer };
    });
  }

  private async loadFinalizationSnapshot(
    tx: Prisma.TransactionClient,
    attemptId: string,
  ): Promise<SubmitQuizAttemptRecord | null> {
    const attempt = await tx.assessmentAttempt.findFirst({
      where: { id: attemptId },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,

        assessment: {
          select: {
            id: true,
            courseId: true,

            title: true,
            type: true,
            isCertificateQuiz: true,
            status: true,

            isActive: true,
            deletedAt: true,

            totalPoints: true,
            passingScore: true,

            maxAttempts: true,
            timeLimitMinutes: true,

            availableFrom: true,
            availableUntil: true,

            reviewTiming: true,
            reviewContent: true,
          },
        },

        projectSubmission: { select: { id: true } },
        answers: {
          select: {
            id: true,
            questionId: true,
            textAnswer: true,
          },
        },

        questions: {
          orderBy: { position: 'asc' },
          select: {
            position: true,
            question: {
              select: {
                id: true,
                questionText: true,
                type: true,
                explanation: true,
                points: true,
                isActive: true,
                deletedAt: true,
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
        },
      },
    });

    if (!attempt) {
      return null;
    }

    const questions: SubmitQuizAttemptQuestionRecord[] = attempt.questions.map(
      ({ position, question }) => ({
        id: question.id,
        questionText: question.questionText,
        type: question.type,
        explanation: question.explanation,
        points: question.points,
        order: position,
        isActive: question.isActive,
        deletedAt: question.deletedAt,
        answer: question.answers[0] ?? null,
      }),
    );

    const assignedQuestionIds = new Set(questions.map(({ id }) => id));

    const savedAnswers: SubmitQuizAttemptAnswerRecord[] =
      attempt.answers.filter(({ questionId }) =>
        assignedQuestionIds.has(questionId),
      );

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      learnerId: attempt.learnerId,

      attemptNumber: attempt.attemptNumber,
      status: attempt.status,

      score: attempt.score,
      maxScore: attempt.maxScore,
      passed: attempt.passed,

      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,

      assessment: {
        id: attempt.assessment.id,
        courseId: attempt.assessment.courseId,

        title: attempt.assessment.title,
        type: attempt.assessment.type,
        isCertificateQuiz: attempt.assessment.isCertificateQuiz,
        status: attempt.assessment.status,

        isActive: attempt.assessment.isActive,
        deletedAt: attempt.assessment.deletedAt,

        totalPoints: attempt.assessment.totalPoints,
        passingScore: attempt.assessment.passingScore,

        maxAttempts: attempt.assessment.maxAttempts,
        timeLimitMinutes: attempt.assessment.timeLimitMinutes,

        availableFrom: attempt.assessment.availableFrom,
        availableUntil: attempt.assessment.availableUntil,

        reviewTiming: attempt.assessment.reviewTiming,
        reviewContent: attempt.assessment.reviewContent,
      },

      questions,
      savedAnswers,
      projectSubmission: attempt.projectSubmission,
    };
  }

  async finalizeAttemptTransaction(
    attemptId: string,
    decide: AttemptFinalizationCallback,
    certify?: EvaluateCourseCertification,
  ): Promise<FinalizedAttemptRecord | null> {
    return this.prisma.$transaction(
      async (tx) => {
        const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM assessment_attempts
        WHERE id = ${attemptId} AND status = ${AssessmentAttemptStatus.IN_PROGRESS}
        FOR UPDATE
      `;
        if (locked.length === 0) return null;
        const snapshot = await this.loadFinalizationSnapshot(tx, attemptId);
        if (!snapshot) return null;
        const write = decide(snapshot);
        if (!write) return null;
        const certification =
          certify && snapshot.assessment.isCertificateQuiz
            ? await lockCertificationSession(tx, {
                learnerId: snapshot.learnerId,
                courseId: snapshot.assessment.courseId,
              })
            : null;
        for (const answer of write.gradedAnswers) {
          const updated = await tx.assessmentAttemptAnswer.updateMany({
            where: { id: answer.attemptAnswerId, attemptId },
            data: {
              isCorrect: answer.isCorrect,
              pointsEarned: answer.pointsEarned,
            },
          });
          if (updated.count !== 1)
            throw new Error('Attempt answer changed during finalization.');
        }
        const attempt = await tx.assessmentAttempt.update({
          where: { id: attemptId },
          data: {
            status: write.status,
            score: write.score,
            maxScore: write.maxScore,
            passed: write.passed,
            submittedAt: write.submittedAt,
          },
          select: {
            id: true,
            assessmentId: true,
            learnerId: true,
            attemptNumber: true,
            status: true,
            score: true,
            maxScore: true,
            passed: true,
            startedAt: true,
            submittedAt: true,
          },
        });
        const certificateAwarded =
          certification && certify ? await certify(certification) : false;
        return {
          snapshot,
          attempt,
          gradedAnswers: write.gradedAnswers,
          certificateAwarded,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async countLearnerAttempts(
    assessmentId: string,
    learnerId: string,
  ): Promise<number> {
    return this.prisma.assessmentAttempt.count({
      where: {
        assessmentId,
        learnerId,
      },
    });
  }

  async findAttemptResult(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    learnerId: string,
  ): Promise<AttemptResultRecord | null> {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: {
        id: attemptId,
        assessmentId,
        learnerId,
        assessment: {
          courseId,
        },
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        score: true,
        maxScore: true,
        passed: true,

        startedAt: true,
        submittedAt: true,

        assessment: {
          select: {
            id: true,
            courseId: true,

            title: true,
            type: true,
            status: true,

            isActive: true,
            deletedAt: true,

            maxAttempts: true,
            availableFrom: true,
            availableUntil: true,

            reviewTiming: true,
            reviewContent: true,

            questions: {
              orderBy: {
                order: 'asc',
              },
              select: {
                id: true,
                questionText: true,
                type: true,
                explanation: true,

                points: true,
                order: true,

                answers: {
                  take: 1,
                  select: {
                    correctOptionAnswer: true,
                    correctTextAnswer: true,
                  },
                },
              },
            },
          },
        },
        questions: {
          orderBy: { position: 'asc' },
          select: {
            position: true,
            question: {
              select: {
                id: true,
                questionText: true,
                type: true,
                explanation: true,
                points: true,
                answers: {
                  take: 1,
                  select: {
                    correctOptionAnswer: true,
                    correctTextAnswer: true,
                  },
                },
              },
            },
          },
        },
        answers: {
          select: {
            questionId: true,
            textAnswer: true,
            isCorrect: true,
            pointsEarned: true,
          },
        },

        projectSubmission: {
          select: {
            id: true,
            status: true,

            githubUrl: true,
            deployUrl: true,
            documentUrl: true,
            note: true,

            score: true,
            feedback: true,

            submittedAt: true,
            gradedAt: true,
          },
        },
      },
    });

    if (!attempt) {
      return null;
    }

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      learnerId: attempt.learnerId,

      attemptNumber: attempt.attemptNumber,
      status: attempt.status,

      score: attempt.score,
      maxScore: attempt.maxScore,
      passed: attempt.passed,

      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,

      assessment: {
        id: attempt.assessment.id,
        courseId: attempt.assessment.courseId,

        title: attempt.assessment.title,
        type: attempt.assessment.type,
        status: attempt.assessment.status,

        isActive: attempt.assessment.isActive,
        deletedAt: attempt.assessment.deletedAt,

        maxAttempts: attempt.assessment.maxAttempts,
        availableFrom: attempt.assessment.availableFrom,
        availableUntil: attempt.assessment.availableUntil,

        reviewTiming: attempt.assessment.reviewTiming,
        reviewContent: attempt.assessment.reviewContent,
      },

      questions:
        attempt.assessment.type === AssessmentType.QUIZ
          ? attempt.questions.map(({ position, question }) => ({
              id: question.id,
              questionText: question.questionText,
              type: question.type,
              explanation: question.explanation,
              points: question.points,
              order: position,
              answer: question.answers[0] ?? null,
            }))
          : attempt.assessment.questions.map((question) => ({
              id: question.id,
              questionText: question.questionText,
              type: question.type,
              explanation: question.explanation,
              points: question.points,
              order: question.order,
              answer: question.answers[0] ?? null,
            })),

      answers: attempt.answers,

      projectSubmission: attempt.projectSubmission,
    };
  }

  async findProjectAttemptForSubmit(
    courseId: string,
    assessmentId: string,
    attemptId: string,
    learnerId: string,
  ): Promise<SubmitProjectAttemptRecord | null> {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: {
        id: attemptId,
        assessmentId,
        learnerId,
        assessment: {
          courseId,
        },
      },
      select: {
        id: true,
        assessmentId: true,
        learnerId: true,

        attemptNumber: true,
        status: true,

        startedAt: true,
        submittedAt: true,

        assessment: {
          select: {
            id: true,
            courseId: true,

            title: true,
            type: true,
            status: true,

            isActive: true,
            deletedAt: true,

            timeLimitMinutes: true,

            availableFrom: true,
            availableUntil: true,
          },
        },

        projectSubmission: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!attempt) {
      return null;
    }

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      learnerId: attempt.learnerId,

      attemptNumber: attempt.attemptNumber,
      status: attempt.status,

      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,

      assessment: {
        id: attempt.assessment.id,
        courseId: attempt.assessment.courseId,

        title: attempt.assessment.title,
        type: attempt.assessment.type,
        status: attempt.assessment.status,

        isActive: attempt.assessment.isActive,
        deletedAt: attempt.assessment.deletedAt,

        timeLimitMinutes: attempt.assessment.timeLimitMinutes,

        availableFrom: attempt.assessment.availableFrom,
        availableUntil: attempt.assessment.availableUntil,
      },

      projectSubmission: attempt.projectSubmission,
    };
  }

  async submitProjectTransaction(
    data: SubmitProjectWriteData,
    assertAllowed: (context: AttemptWriteContext) => void,
  ): Promise<SubmittedProjectRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const lockedAttempt = await tx.$queryRaw<{ id: string }[]>`
        SELECT id
        FROM assessment_attempts
        WHERE id = ${data.attemptId}
          AND status = ${AssessmentAttemptStatus.IN_PROGRESS}
        FOR UPDATE
      `;

      if (lockedAttempt.length === 0) {
        return null;
      }

      assertAllowed(await this.loadWriteContext(tx, data.attemptId));

      const existingSubmission = await tx.projectSubmission.findUnique({
        where: {
          attemptId: data.attemptId,
        },
        select: {
          id: true,
        },
      });

      if (existingSubmission) {
        return null;
      }

      const submission = await tx.projectSubmission.create({
        data: {
          attemptId: data.attemptId,

          githubUrl: data.githubUrl ?? null,
          deployUrl: data.deployUrl ?? null,
          documentUrl: data.documentUrl ?? null,
          note: data.note ?? null,

          status: ProjectSubmissionStatus.SUBMITTED,

          submittedAt: data.submittedAt,
        },
        select: {
          id: true,
          attemptId: true,

          status: true,

          githubUrl: true,
          deployUrl: true,
          documentUrl: true,
          note: true,

          score: true,
          feedback: true,

          submittedAt: true,
          gradedAt: true,
        },
      });

      await tx.assessmentAttempt.update({
        where: {
          id: data.attemptId,
        },
        data: {
          status: AssessmentAttemptStatus.SUBMITTED,
          submittedAt: data.submittedAt,
        },
      });

      return submission;
    });
  }
}
