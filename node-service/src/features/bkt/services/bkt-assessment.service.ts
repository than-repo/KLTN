import { Injectable } from '@nestjs/common';
import type {
  BktAdaptiveMasteryState,
  BktAssessmentInput,
  BktAssessmentResult,
  BktPrediction,
} from '../bkt.interfaces';
import { BktService } from './bkt.service';

@Injectable()
export class BktAssessmentService {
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
}
