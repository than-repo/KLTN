import type {
  BktAnswer,
  BktAssessmentInput,
} from '../../../../../src/features/bkt/bkt.interfaces';
import { BktAssessmentService } from '../../../../../src/features/bkt/services/bkt-assessment.service';
import { BktService } from '../../../../../src/features/bkt/services/bkt.service';

const initialParameters = { prior: 0.2, guesses: 0.2, slips: 0.1, learns: 0.1 };

function gradedAnswers(outcomes: readonly (0 | 1)[]): BktAnswer[] {
  return outcomes.map((correct, orderId) => ({
    userId: 'learner',
    skillName: 'skill',
    orderId,
    correct,
  }));
}

describe('BktAssessmentService', () => {
  const service = new BktAssessmentService(new BktService());

  it('carries adaptive state through an interrupted recovery with pre-fit forecasts', () => {
    const perfectAnswers = Array<0 | 1>(30).fill(1);
    const priorAssessments: (0 | 1)[][] = [
      [
        0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0,
        1, 1, 0, 0, 0, 0,
      ],
      [
        0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0,
        1, 0, 0, 1, 0, 0,
      ],
      [
        1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0,
        0, 1, 0, 1, 0, 0,
      ],
      [
        0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
        1, 0, 0, 0, 0, 1,
      ],
      [
        0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0,
        0, 1, 0, 0, 0, 1,
      ],
      perfectAnswers,
    ];
    let nextInput: BktAssessmentInput = {
      parameters: initialParameters,
      answers: [],
      adaptiveMastery: {},
    };
    for (const answers of priorAssessments) {
      const result = service.processAssessment({
        ...nextInput,
        answers: gradedAnswers(answers),
      });
      nextInput = {
        parameters: result.parameters,
        answers: [],
        previousMastery: result.masteryAfter,
        adaptiveMastery: result.adaptiveMastery,
      };
    }

    const weakerQuiz = service.processAssessment({
      ...nextInput,
      answers: gradedAnswers([
        0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1,
      ]),
    });
    const perfectQuiz = service.processAssessment({
      ...nextInput,
      answers: gradedAnswers(perfectAnswers),
    });

    expect(weakerQuiz.predictions[0].predictedCorrect).toBe(
      perfectQuiz.predictions[0].predictedCorrect,
    );
    expect(weakerQuiz.masteryAfter).toBeCloseTo(0.05179, 5);
    expect(perfectQuiz.masteryAfter).toBeCloseTo(0.444586, 6);

    const renewedRecovery = service.processAssessment({
      parameters: weakerQuiz.parameters,
      answers: gradedAnswers(perfectAnswers),
      previousMastery: weakerQuiz.masteryAfter,
      adaptiveMastery: weakerQuiz.adaptiveMastery,
    });
    expect(renewedRecovery.masteryAfter).toBeCloseTo(0.369387, 6);
  });

  it('preserves rolling accuracy when an assessment has no answers', () => {
    const result = service.processAssessment({
      parameters: initialParameters,
      answers: [],
      previousMastery: 0.4,
      adaptiveMastery: { rollingAccuracy: 0.3 },
    });

    expect(result.predictions).toEqual([]);
    expect(result.masteryAfter).toBe(0.4);
    expect(result.adaptiveMastery).toEqual({ rollingAccuracy: 0.3 });
  });
});
