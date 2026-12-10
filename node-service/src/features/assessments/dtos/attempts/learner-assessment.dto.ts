// src/features/assessments/dtos/attempts/learner-assessment.dto.ts

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

//current situation
export enum LearnerAssessmentState {
  FINALIZING = 'FINALIZING',
  CAN_START = 'CAN_START',
  CAN_CONTINUE = 'CAN_CONTINUE',

  MAX_ATTEMPTS_REACHED = 'MAX_ATTEMPTS_REACHED',
  NOT_AVAILABLE = 'NOT_AVAILABLE',
}

export enum LearnerAssessmentAction {
  START = 'START',
  CONTINUE = 'CONTINUE',
  VIEW_RESULT = 'VIEW_RESULT',
  NONE = 'NONE',
}

export class LearnerAssessmentAvailableActionDto {
  @ApiProperty({
    enum: [LearnerAssessmentAction.START, LearnerAssessmentAction.CONTINUE],
  })
  readonly action!:
    LearnerAssessmentAction.START | LearnerAssessmentAction.CONTINUE;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Required for CONTINUE and VIEW_RESULT. Omitted for START.',
  })
  readonly attemptId?: string;
}

export class LearnerLatestAttemptDto {
  readonly attemptId!: string;
  readonly attemptNumber!: number;
  readonly status!: string;

  readonly score?: number | null;
  readonly maxScore?: number | null;
  readonly passed!: boolean;

  readonly startedAt!: Date;
  readonly submittedAt?: Date | null;

  /**
   * Earliest configured deadline: the attempt's timer or assessment closing.
   * Calculated by the backend; null when neither is configured.
   */
  readonly expiresAt?: Date | null;
}

export class LearnerAssessmentDto {
  readonly assessmentId!: string;

  readonly title!: string;
  readonly description?: string | null;
  readonly type!: string;
  @ApiProperty()
  readonly isCertificateQuiz!: boolean;

  readonly totalPoints!: number;
  readonly passingScore?: number | null;

  readonly maxAttempts?: number | null;
  readonly timeLimitMinutes?: number | null;

  readonly availableFrom?: Date | null;
  readonly availableUntil?: Date | null;

  /**
   * Attempt summary for this learner.
   */
  readonly attemptsUsed!: number;
  readonly attemptsRemaining?: number | null;

  /**
   * Main state for FE.
   */
  @ApiProperty({ enum: LearnerAssessmentState })
  readonly state!: LearnerAssessmentState;

  /**
   * Latest attempt, if learner has any attempt.
   */
  readonly latestAttempt?: LearnerLatestAttemptDto | null;
}
