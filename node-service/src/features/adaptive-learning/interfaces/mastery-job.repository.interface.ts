import type {
  BktAssessmentResult,
  BktParameters,
} from '../../bkt/bkt.interfaces';

export interface MasteryQueueKey {
  learnerId: string;
  courseId: string;
}

export type AdaptiveSkillStatus = 'UNASSESSED' | 'WEAK' | 'OKAY' | 'REVIEW';

export interface SkillClassification {
  status: AdaptiveSkillStatus;
  pendingAnswerCount: number;
  evaluatedAnswerCount: number;
  evaluatedMastery: number | null;
  evaluatedAt: Date | null;
  lastOkayMastery: number | null;
  lastOkayAt: Date | null;
}

export const UNASSESSED_SKILL: SkillClassification = {
  status: 'UNASSESSED',
  pendingAnswerCount: 0,
  evaluatedAnswerCount: 0,
  evaluatedMastery: null,
  evaluatedAt: null,
  lastOkayMastery: null,
  lastOkayAt: null,
};

export interface SkillEvidence {
  answerCount: number;
  mastery: number;
  submittedAt: Date;
}

export interface ClassificationPolicy {
  key: string;
  evaluate(
    previous: SkillClassification,
    evidence: SkillEvidence,
  ): SkillClassification;
}

export interface MasteryEvidenceAnswer {
  skillId: string;
  skillName: string;
  orderId: number;
  correct: 0 | 1;
}

export interface CurrentSkillMastery {
  parameters: BktParameters;
  masteryScore: number;
  rollingAccuracy: number | null;
}

export type CalculateSkillMastery = (
  answers: MasteryEvidenceAnswer[],
  learnerId: string,
  previous: CurrentSkillMastery | null,
) => BktAssessmentResult;

export interface IMasteryJobRepository {
  assign(attemptId: string): Promise<MasteryQueueKey | null>;
  findRunnableQueues(limit: number): Promise<MasteryQueueKey[]>;
  findPendingHead(queue: MasteryQueueKey): Promise<string | null>;
  process(
    queue: MasteryQueueKey,
    attemptId: string,
    policy: ClassificationPolicy,
    calculate: CalculateSkillMastery,
  ): Promise<void>;
  fail(attemptId: string): Promise<boolean>;
  ensureClassification(
    queue: MasteryQueueKey,
    policy: ClassificationPolicy,
  ): Promise<void>;
}
