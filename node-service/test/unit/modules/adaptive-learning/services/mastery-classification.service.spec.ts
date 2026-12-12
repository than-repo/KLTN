import { ConfigService } from '@nestjs/config';
import { UNASSESSED_SKILL } from '../../../../../src/features/adaptive-learning/interfaces/mastery-job.repository.interface';
import { MasteryClassificationService } from '../../../../../src/features/adaptive-learning/services/mastery-classification.service';

describe('Mastery classification', () => {
  const policy = new MasteryClassificationService(
    new ConfigService({
      ADAPTIVE_MIN_GRADED_ANSWERS: '3',
      ADAPTIVE_MASTERY_THRESHOLD: '0.7',
    }),
  );
  const firstAttempt = new Date('2026-12-01T10:00:00.000Z');
  const secondAttempt = new Date('2026-12-02T10:00:00.000Z');
  const thirdAttempt = new Date('2026-12-03T10:00:00.000Z');

  it('waits for the evidence minimum and carries forward answers from short quizzes', () => {
    const first = policy.evaluate(UNASSESSED_SKILL, {
      answerCount: 2,
      mastery: 0.5,
      submittedAt: firstAttempt,
    });
    expect(first).toEqual({ ...UNASSESSED_SKILL, pendingAnswerCount: 2 });

    const second = policy.evaluate(first, {
      answerCount: 2,
      mastery: 0.69,
      submittedAt: secondAttempt,
    });
    expect(second).toEqual({
      ...UNASSESSED_SKILL,
      status: 'WEAK',
      pendingAnswerCount: 0,
      evaluatedAnswerCount: 4,
      evaluatedMastery: 0.69,
      evaluatedAt: secondAttempt,
    });
  });

  it('keeps a past Okay result when a later group warrants Review', () => {
    const okay = policy.evaluate(UNASSESSED_SKILL, {
      answerCount: 3,
      mastery: 0.7,
      submittedAt: firstAttempt,
    });
    expect(okay.status).toBe('OKAY');
    const partial = policy.evaluate(okay, {
      answerCount: 1,
      mastery: 0.5,
      submittedAt: secondAttempt,
    });
    expect(partial).toEqual({ ...okay, pendingAnswerCount: 1 });

    const review = policy.evaluate(partial, {
      answerCount: 2,
      mastery: 0.45,
      submittedAt: thirdAttempt,
    });
    expect(review).toMatchObject({
      status: 'REVIEW',
      evaluatedMastery: 0.45,
      evaluatedAt: thirdAttempt,
      evaluatedAnswerCount: 3,
      lastOkayMastery: 0.7,
      lastOkayAt: firstAttempt,
    });
  });
});
