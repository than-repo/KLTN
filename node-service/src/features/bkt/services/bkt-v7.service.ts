import { Injectable } from '@nestjs/common';
import type {
  BktAdaptiveMasteryState,
  BktAnswer,
  BktAssessmentInput,
  BktAssessmentReplay,
  BktAssessmentResult,
  BktParameters,
  BktPrediction,
} from '../bkt.interfaces';
import {
  BAD_QUIZZES,
  BktService,
  DEMO_DROP,
  DEMO_QUIZZES2,
} from './bkt.service';

type QuizLearningPolicy = 'perAnswer' | 'postQuiz' | 'evidenceOnly';

export enum BktV72Scenario {
  IMPROVING = 'improving',
  RECOVERY = 'recovery',
  DROP = 'drop',
}

export enum BktV72MasteryPolicy {
  CONDITIONAL = 'conditional',
  ADAPTIVE = 'adaptive',
}

const RECOVERY_GAIN_LIMITS = [0.2, 0.1, 0.2, 0.3] as const;
const RECOVERY_WINDOW = 3;

const DEMO_INITIAL_PARAMETERS: BktParameters = {
  prior: 0.2,
  guesses: 0.2,
  slips: 0.1,
  learns: 0.1,
};

@Injectable()
export class BktV7Service {
  constructor(private readonly bktService: BktService) {}

  processAssessment({
    parameters,
    answers,
    previousMastery,
    adaptiveMastery,
  }: BktAssessmentInput): BktAssessmentResult {
    const { prior, guesses, slips, learns } = parameters;
    if (
      ![prior, guesses, slips, learns].every(
        (value) => Number.isFinite(value) && value > 0 && value < 1,
      ) ||
      guesses + slips >= 1
    ) {
      throw new Error('Invalid BKT parameters for assessment processing.');
    }

    const rollingAccuracy = adaptiveMastery?.rollingAccuracy;
    if (
      rollingAccuracy !== undefined &&
      (!Number.isFinite(rollingAccuracy) ||
        rollingAccuracy < 0 ||
        rollingAccuracy > 1)
    ) {
      throw new Error(
        'Rolling accuracy must be a probability between 0 and 1.',
      );
    }

    if (
      previousMastery !== undefined &&
      (!Number.isFinite(previousMastery) ||
        previousMastery < 0 ||
        previousMastery > 1)
    ) {
      throw new Error(
        'Previous mastery must be a probability between 0 and 1.',
      );
    }

    const masteryAtForecast = previousMastery ?? prior;
    if (answers.length === 0) {
      return {
        parameters: { ...parameters },
        predictions: [],
        masteryAfter: masteryAtForecast,
        usedFallback: false,
        ...(adaptiveMastery && { adaptiveMastery: { ...adaptiveMastery } }),
      };
    }

    const { userId, skillName } = answers[0];
    const orderIds = new Set<number>();
    let correctCount = 0;

    for (const answer of answers) {
      if (
        typeof answer.userId !== 'string' ||
        !answer.userId.trim() ||
        typeof answer.skillName !== 'string' ||
        !answer.skillName.trim()
      ) {
        throw new Error('Each answer must identify a learner and a skill.');
      }
      if (answer.userId !== userId || answer.skillName !== skillName) {
        throw new Error(
          'Process one learner and one skill per assessment call.',
        );
      }
      if (!Number.isSafeInteger(answer.orderId) || answer.orderId < 0) {
        throw new Error('Answer order IDs must be non-negative safe integers.');
      }
      if (orderIds.has(answer.orderId)) {
        throw new Error(
          'Answer order IDs must be unique within an assessment.',
        );
      }
      if (answer.correct !== 0 && answer.correct !== 1) {
        throw new Error('Graded answers must be either 0 or 1.');
      }
      orderIds.add(answer.orderId);
      correctCount += answer.correct;
    }

    const orderedAnswers = [...answers].sort((a, b) => a.orderId - b.orderId);
    const predictedCorrect = this.bktService.predictCorrectness(
      masteryAtForecast,
      parameters,
    );
    const fittedParameters = this.bktService.fitSkillV2(
      orderedAnswers.map(({ correct }) => correct),
      parameters,
    );
    const activeParameters = fittedParameters ?? { ...parameters };
    const openingMastery = previousMastery ?? activeParameters.prior;
    let rawMastery = openingMastery;
    let mastery = openingMastery;
    let lowerBound = 0;
    let upperBound = 1;
    let nextAdaptiveMastery: BktAdaptiveMasteryState | undefined;

    if (adaptiveMastery !== undefined) {
      const expectedAccuracy = rollingAccuracy ?? predictedCorrect;
      const accuracy = correctCount / orderedAnswers.length;
      const agreement = 1 - Math.abs(accuracy - expectedAccuracy);
      const allowedFraction = 1 - Math.exp(-(agreement ** 2));

      lowerBound = openingMastery * (1 - allowedFraction);
      upperBound = openingMastery + (1 - openingMastery) * allowedFraction;
      nextAdaptiveMastery = {
        rollingAccuracy: (expectedAccuracy + accuracy) / 2,
      };
    }

    const predictions = orderedAnswers.map(
      ({ orderId, correct }, index): BktPrediction => {
        const masteryBefore = mastery;
        // Accumulate raw evidence across the quiz before bounding each estimate.
        rawMastery = this.bktService.updateMasteryAfterAnswer(
          rawMastery,
          correct,
          activeParameters,
        );
        const masteryAfterAnswer = Math.min(
          upperBound,
          Math.max(lowerBound, rawMastery),
        );
        mastery =
          index === orderedAnswers.length - 1
            ? this.bktService.applyLearning(
                masteryAfterAnswer,
                activeParameters,
              )
            : masteryAfterAnswer;

        return {
          userId,
          skillName,
          orderId,
          correct,
          masteryBefore,
          predictedCorrect,
          masteryAfterAnswer,
          masteryAfterLearning: mastery,
        };
      },
    );

    return {
      parameters: activeParameters,
      predictions,
      masteryAfter: mastery,
      usedFallback: fittedParameters === null,
      ...(nextAdaptiveMastery && { adaptiveMastery: nextAdaptiveMastery }),
    };
  }

  stimulateRunning(): BktAssessmentReplay[] {
    let parameters = { ...DEMO_INITIAL_PARAMETERS };
    let previousMastery: number | undefined;
    let nextOrderId = 1;

    return DEMO_QUIZZES2.map(({ answers }) => {
      const assessment = this.processAssessment({
        parameters,
        answers: this.createDemoAnswers(answers, nextOrderId),
        previousMastery,
      });

      parameters = assessment.parameters;
      previousMastery = assessment.masteryAfter;
      nextOrderId += answers.length;

      return {
        parameters,
        masteryBefore: assessment.predictions[0].masteryBefore,
        masteryAfter: assessment.masteryAfter,
        predictions: assessment.predictions,
      };
    });
  }

  viewOneCaseV7_1(): BktAssessmentReplay[] {
    return this.stimulateRunning();
  }

  viewOneCaseV7_2(
    scenario: BktV72Scenario,
    policy = BktV72MasteryPolicy.CONDITIONAL,
  ): BktAssessmentReplay[] {
    const quizzes =
      scenario === BktV72Scenario.IMPROVING
        ? DEMO_QUIZZES2
        : scenario === BktV72Scenario.DROP
          ? DEMO_DROP
          : BAD_QUIZZES;

    let parameters = { ...DEMO_INITIAL_PARAMETERS };
    let previousMastery: number | undefined;
    let nextOrderId = 1;
    let adaptiveMastery: BktAdaptiveMasteryState | undefined =
      policy === BktV72MasteryPolicy.ADAPTIVE ? {} : undefined;
    let weakQuizStreak = 0;
    let recentRecoveryQuizzes: boolean[] | undefined;

    return quizzes.map(({ answers }) => {
      const assessment = this.processAssessment({
        parameters,
        answers: this.createDemoAnswers(answers, nextOrderId),
        previousMastery,
        adaptiveMastery,
      });
      const firstPrediction = assessment.predictions[0];
      let predictions = assessment.predictions;
      adaptiveMastery = assessment.adaptiveMastery;

      if (adaptiveMastery === undefined) {
        const accuracy =
          answers.reduce<number>((total, answer) => total + answer, 0) /
          answers.length;
        const strongQuiz = accuracy >= 0.8;

        if (
          recentRecoveryQuizzes === undefined &&
          weakQuizStreak >= 3 &&
          strongQuiz &&
          accuracy + Number.EPSILON >= firstPrediction.predictedCorrect + 0.15
        ) {
          recentRecoveryQuizzes = [];
        }

        if (recentRecoveryQuizzes !== undefined) {
          recentRecoveryQuizzes = [
            ...recentRecoveryQuizzes.slice(1 - RECOVERY_WINDOW),
            strongQuiz,
          ];
          const confirmations = recentRecoveryQuizzes.filter(Boolean).length;
          predictions = this.boundRecoveryPredictions(
            assessment,
            confirmations,
          );

          if (confirmations === RECOVERY_WINDOW) {
            recentRecoveryQuizzes = undefined;
          }
        }

        weakQuizStreak = accuracy < 0.5 ? weakQuizStreak + 1 : 0;
      }

      parameters = assessment.parameters;
      previousMastery =
        predictions[predictions.length - 1].masteryAfterLearning;
      nextOrderId += answers.length;

      return {
        parameters,
        masteryBefore: firstPrediction.masteryBefore,
        masteryAfter: previousMastery,
        predictions,
      };
    });
  }

  private boundRecoveryPredictions(
    assessment: BktAssessmentResult,
    confirmations: number,
  ): BktPrediction[] {
    const { parameters, predictions } = assessment;
    const initialMastery = predictions[0].masteryBefore;
    const lowerBound = initialMastery - Math.min(0.2, initialMastery / 2);
    const upperBound = Math.min(
      1,
      initialMastery + RECOVERY_GAIN_LIMITS[confirmations],
    );
    let mastery = initialMastery;

    return predictions.map((prediction, index) => {
      const masteryBefore = mastery;
      const masteryAfterAnswer = Math.min(
        upperBound,
        Math.max(lowerBound, prediction.masteryAfterAnswer),
      );
      mastery =
        index === predictions.length - 1
          ? this.bktService.applyLearning(masteryAfterAnswer, parameters)
          : masteryAfterAnswer;

      return {
        ...prediction,
        masteryBefore,
        masteryAfterAnswer,
        masteryAfterLearning: mastery,
      };
    });
  }

  private createDemoAnswers(
    answers: (0 | 1)[],
    firstOrderId: number,
  ): BktAnswer[] {
    return answers.map((correct, index) => ({
      userId: 'demo-learner-001',
      skillName: 'Solving One-Step Equations',
      orderId: firstOrderId + index,
      correct,
    }));
  }

  private scoreQuizForecast(
    predictedCorrect: number[],
    answers: (0 | 1)[],
  ): { totalLogLoss: number; totalBrierScore: number } {
    const epsilon = 1e-15;
    let totalLogLoss = 0;
    let totalBrierScore = 0;

    for (const [index, correct] of answers.entries()) {
      const forecast = predictedCorrect[index];
      const clipped = Math.min(1 - epsilon, Math.max(epsilon, forecast));
      totalLogLoss -= correct === 1 ? Math.log(clipped) : Math.log1p(-clipped);
      totalBrierScore += (forecast - correct) ** 2;
    }

    return { totalLogLoss, totalBrierScore };
  }
}
