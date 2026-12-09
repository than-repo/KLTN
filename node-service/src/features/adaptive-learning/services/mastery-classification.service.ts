import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  ClassificationPolicy,
  SkillClassification,
  SkillEvidence,
} from '../interfaces/mastery-job.repository.interface';

@Injectable()
export class MasteryClassificationService implements ClassificationPolicy {
  readonly key: string;
  private readonly threshold: number;
  private readonly minimumAnswers: number;

  constructor(config: ConfigService) {
    this.minimumAnswers = Number(
      config.get('ADAPTIVE_MIN_GRADED_ANSWERS') ?? 3,
    );
    this.threshold = Number(config.get('ADAPTIVE_MASTERY_THRESHOLD') ?? 0.7);
    if (
      !Number.isSafeInteger(this.minimumAnswers) ||
      this.minimumAnswers < 1 ||
      this.minimumAnswers > 2_147_483_647 ||
      !Number.isFinite(this.threshold) ||
      this.threshold <= 0 ||
      this.threshold > 1
    ) {
      throw new Error('Invalid adaptive learning classification policy.');
    }
    this.key = `${this.minimumAnswers}:${this.threshold}`;
  }

  evaluate(
    previous: SkillClassification,
    evidence: SkillEvidence,
  ): SkillClassification {
    if (evidence.answerCount === 0) return previous;
    const count = previous.pendingAnswerCount + evidence.answerCount;
    if (count < this.minimumAnswers)
      return { ...previous, pendingAnswerCount: count };

    const okay = evidence.mastery >= this.threshold;
    return {
      status: okay ? 'OKAY' : previous.lastOkayAt ? 'REVIEW' : 'WEAK',
      pendingAnswerCount: 0,
      evaluatedAnswerCount: count,
      evaluatedMastery: evidence.mastery,
      evaluatedAt: evidence.submittedAt,
      lastOkayMastery: okay ? evidence.mastery : previous.lastOkayMastery,
      lastOkayAt: okay ? evidence.submittedAt : previous.lastOkayAt,
    };
  }
}
