import type { BktAnswer, BktAssessmentInput } from '../bkt.interfaces';
import {
  BktV72MasteryPolicy,
  BktV72Scenario,
  BktV7Service,
} from './bkt-v7.service';
import { BAD_QUIZZES, BktService, DEMO_QUIZZES2 } from './bkt.service';

const initialParameters = { prior: 0.2, guesses: 0.2, slips: 0.1, learns: 0.1 };

function gradedAnswers(outcomes: (0 | 1)[]): BktAnswer[] {
  return outcomes.map((correct, orderId) => ({
    userId: 'learner',
    skillName: 'skill',
    orderId,
    correct,
  }));
}

describe('BktV7Service adaptive mastery limit', () => {
  const bkt = new BktService();
  const service = new BktV7Service(bkt);

  afterEach(() => jest.restoreAllMocks());

  it.each([
    {
      scenario: BktV72Scenario.IMPROVING,
      fixtures: DEMO_QUIZZES2,
      expected: [0.114553, 0.411028, 0.683769, 0.623595, 0.828134],
    },
    {
      scenario: BktV72Scenario.RECOVERY,
      fixtures: BAD_QUIZZES,
      expected: [
        0.100806, 0.043728, 0.018808, 0.007642, 0.00348, 0.121243, 0.444586,
        0.725148,
      ],
    },
  ])(
    'replays the $scenario fixture with the adaptive policy',
    ({ scenario, fixtures, expected }) => {
      const learning = jest.spyOn(bkt, 'applyLearning');
      const fit = jest.spyOn(bkt, 'fitSkillV2');
      const quizzes = service.viewOneCaseV7_2(
        scenario,
        BktV72MasteryPolicy.ADAPTIVE,
      );

      expect(quizzes).toHaveLength(expected.length);
      expect(learning).toHaveBeenCalledTimes(expected.length);
      expect(fit).toHaveBeenCalledTimes(expected.length);
      for (const [index, quiz] of quizzes.entries()) {
        const answers = fixtures[index].answers;
        const last = quiz.predictions[quiz.predictions.length - 1];
        const previous = quizzes[index - 1];
        expect(Object.keys(quiz).sort()).toEqual([
          'masteryAfter',
          'masteryBefore',
          'parameters',
          'predictions',
        ]);
        expect(quiz.predictions.map(({ correct }) => correct)).toEqual(answers);
        expect(fit).toHaveBeenNthCalledWith(
          index + 1,
          answers,
          previous?.parameters ?? initialParameters,
        );
        expect(quiz.masteryBefore).toBe(
          previous?.masteryAfter ?? quiz.parameters.prior,
        );
        expect(learning).toHaveBeenNthCalledWith(
          index + 1,
          last.masteryAfterAnswer,
          quiz.parameters,
        );
        expect(quiz.masteryAfter).toBe(last.masteryAfterLearning);
        expect(quiz.masteryAfter).toBeCloseTo(expected[index], 6);
        for (const prediction of quiz.predictions.slice(0, -1)) {
          expect(prediction.masteryAfterLearning).toBe(
            prediction.masteryAfterAnswer,
          );
        }
      }
    },
  );

  it('carries adaptive state through an interrupted recovery with pre-fit forecasts', () => {
    let nextInput: BktAssessmentInput = {
      parameters: initialParameters,
      answers: [],
      adaptiveMastery: {},
    };
    for (const { answers } of BAD_QUIZZES.slice(0, 6)) {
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
      answers: gradedAnswers(DEMO_QUIZZES2[3].answers),
    });
    const perfectQuiz = service.processAssessment({
      ...nextInput,
      answers: gradedAnswers(BAD_QUIZZES[6].answers),
    });

    expect(weakerQuiz.predictions[0].predictedCorrect).toBe(
      perfectQuiz.predictions[0].predictedCorrect,
    );
    expect(weakerQuiz.masteryAfter).toBeCloseTo(0.05179, 5);
    expect(perfectQuiz.masteryAfter).toBeCloseTo(0.444586, 6);

    const renewedRecovery = service.processAssessment({
      parameters: weakerQuiz.parameters,
      answers: gradedAnswers(BAD_QUIZZES[7].answers),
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

  it('keeps the conditional policy as the default', () => {
    const quizzes = service.viewOneCaseV7_2(BktV72Scenario.RECOVERY);
    expect(quizzes).toEqual(
      service.viewOneCaseV7_2(
        BktV72Scenario.RECOVERY,
        BktV72MasteryPolicy.CONDITIONAL,
      ),
    );
    expect(quizzes[5].masteryAfter).toBeCloseTo(0.100295, 6);
  });
});
