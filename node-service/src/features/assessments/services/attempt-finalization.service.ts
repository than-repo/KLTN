//src\features\assessments\services\attempt-finalization.service.ts

import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { MasteryJobAssignmentService } from '../../adaptive-learning/services/mastery-job-assignment.service';
import {
  AssessmentAttemptStatus,
  AssessmentStatus,
  AssessmentType,
} from 'generated/prisma/enums';
import type {
  AttemptFinalizationCallback,
  FinalizedAttemptRecord,
  GradedAttemptAnswerWrite,
  IAttemptRepository,
  SubmitQuizAttemptRecord,
} from '../interfaces/attempt.repository.interface';
import type { SubmitAttemptInput } from '../interfaces/learner-assessment-service-input.interface';
import { ATTEMPT_REPOSITORY } from '../repositories/attempt.repository.token';
import { getAttemptDeadline, isAttemptExpired } from '../utils/attempt-timing';

import { AssessmentQuestionType } from '../interfaces/assessment-questions.repository.interface';
import { evaluateCourseCertification } from './course-certification.service';

export interface QuizGrade {
  score: number;
  maxScore: number;
  passed: boolean;
  gradedAnswers: GradedAttemptAnswerWrite[];
}

@Injectable()
export class AttemptFinalizationService {
  private readonly logger = new Logger(AttemptFinalizationService.name);

  constructor(
    @Inject(ATTEMPT_REPOSITORY) private readonly repository: IAttemptRepository,
    @Inject(MasteryJobAssignmentService)
    private readonly masteryJobs: Pick<MasteryJobAssignmentService, 'assign'>,
  ) {}

  submitQuiz(
    input: SubmitAttemptInput,
  ): Promise<FinalizedAttemptRecord | null> {
    return this.finalizeAndAssign(input.attemptId, (attempt) => {
      if (attempt.learnerId !== input.learnerId)
        throw new ForbiddenException(
          'You are not allowed to submit this attempt.',
        );
      if (
        attempt.assessmentId !== input.assessmentId ||
        attempt.assessment.courseId !== input.courseId
      ) {
        throw new BadRequestException(
          'Attempt does not belong to this assessment or course.',
        );
      }
      const assessment = attempt.assessment;
      if (assessment.type !== AssessmentType.QUIZ)
        throw new BadRequestException(
          'Only quiz attempts can be submitted here.',
        );
      if (
        assessment.status !== AssessmentStatus.PUBLISHED ||
        !assessment.isActive ||
        assessment.deletedAt
      ) {
        throw new ForbiddenException('Assessment is not available.');
      }
      const now = new Date();
      if (
        (assessment.availableFrom && now < assessment.availableFrom) ||
        (assessment.availableUntil && now >= assessment.availableUntil)
      ) {
        throw new ForbiddenException(
          'Assessment is outside the available time window.',
        );
      }
      if (
        isAttemptExpired({
          startedAt: attempt.startedAt,
          timeLimitMinutes: assessment.timeLimitMinutes,
          availableUntil: assessment.availableUntil,
          now,
        })
      ) {
        throw new ForbiddenException(
          'Attempt has expired. Finalization is pending.',
        );
      }
      const grade = this.grade(attempt);
      return {
        ...grade,
        status: grade.passed
          ? AssessmentAttemptStatus.PASSED
          : AssessmentAttemptStatus.FAILED,
        submittedAt: now,
      };
    });
  }

  finalizeExpired(attemptId: string): Promise<FinalizedAttemptRecord | null> {
    return this.finalizeAndAssign(attemptId, (attempt) => {
      const timeLimitMinutes = attempt.assessment.timeLimitMinutes;
      const availableUntil = attempt.assessment.availableUntil;
      if (
        !isAttemptExpired({
          startedAt: attempt.startedAt,
          timeLimitMinutes,
          availableUntil,
          now: new Date(),
        }) ||
        attempt.projectSubmission
      )
        return null;
      const submittedAt = getAttemptDeadline(
        attempt.startedAt,
        timeLimitMinutes,
        availableUntil,
      )!;
      if (attempt.assessment.type === AssessmentType.PROJECT) {
        return {
          status: AssessmentAttemptStatus.FAILED,
          score: 0,
          maxScore: attempt.maxScore,
          passed: false,
          submittedAt,
          gradedAnswers: [],
        };
      }
      const grade = this.grade(attempt);
      return {
        ...grade,
        status: grade.passed
          ? AssessmentAttemptStatus.PASSED
          : AssessmentAttemptStatus.FAILED,
        submittedAt,
      };
    });
  }

  private async finalizeAndAssign(
    attemptId: string,
    decide: AttemptFinalizationCallback,
  ): Promise<FinalizedAttemptRecord | null> {
    const finalized = await this.repository.finalizeAttemptTransaction(
      attemptId,
      decide,
      evaluateCourseCertification,
    );
    if (finalized?.snapshot.assessment.type === AssessmentType.QUIZ) {
      try {
        await this.masteryJobs.assign(finalized.attempt.id);
      } catch (error) {
        this.logger.error(
          `Could not assign mastery job for attempt ${attemptId}.`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    return finalized;
  }

  grade(attempt: SubmitQuizAttemptRecord): QuizGrade {
    const questions = attempt.questions.filter(
      (question) => question.isActive && !question.deletedAt,
    );
    if (questions.length === 0) {
      throw new BadRequestException('Assessment has no active questions.');
    }
    const answers = new Map(
      attempt.savedAnswers.map((answer) => [answer.questionId, answer]),
    );
    const gradedAnswers: GradedAttemptAnswerWrite[] = [];
    let score = 0;
    let maxScore = 0;
    for (const question of questions) {
      const correct =
        question.type === AssessmentQuestionType.FILL_IN_THE_BLANK
          ? question.answer?.correctTextAnswer
          : question.answer?.correctOptionAnswer;
      if (
        question.type === AssessmentQuestionType.PROJECT ||
        !correct?.trim() ||
        !Number.isFinite(question.points) ||
        question.points < 0
      ) {
        throw new BadRequestException(
          'Assessment grading is not configured correctly.',
        );
      }
      maxScore += question.points;
      const answer = answers.get(question.id);
      if (!answer) continue;
      const isCorrect =
        answer.textAnswer?.trim().toLowerCase() ===
        correct.trim().toLowerCase();
      const pointsEarned = isCorrect ? question.points : 0;
      score += pointsEarned;
      gradedAnswers.push({
        attemptAnswerId: answer.id,
        isCorrect,
        pointsEarned,
      });
    }
    const passingPercentage = attempt.assessment.passingScore ?? 100;
    if (
      maxScore <= 0 ||
      !Number.isFinite(passingPercentage) ||
      passingPercentage < 0 ||
      passingPercentage > 100
    ) {
      throw new BadRequestException(
        'Assessment grading is not configured correctly.',
      );
    }
    return {
      score,
      maxScore,
      passed: score >= (maxScore * passingPercentage) / 100,
      gradedAnswers,
    };
  }
}
