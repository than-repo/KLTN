import type { BktAnswer, BktPrediction } from 'src/features/bkt/bkt.interfaces';
import { BktService } from 'src/features/bkt/services/bkt.service';

const parameters = { prior: 0.5, learns: 0.1, guesses: 0.2, slips: 0.2 };
const model = {
  skillName: 'Algebra',
  parameters,
  iterations: 1,
  logLikelihood: -1,
};
const answer: BktAnswer = {
  skillName: model.skillName,
  userId: 'learner',
  orderId: 1,
  correct: 1,
};
const prediction: BktPrediction = {
  ...answer,
  masteryBefore: 0.5,
  predictedCorrect: 0.5,
  masteryAfterAnswer: 0.8,
  masteryAfterLearning: 0.82,
};

describe('BktService', () => {
  const service = new BktService();

  it('orders responses per learner and skill and carries learning into the next prediction', () => {
    const responses: BktAnswer[] = [
      { ...answer, orderId: 4, correct: 0 },
      { ...answer, userId: 'other', orderId: 3 },
      { ...answer, skillName: 'Geometry', orderId: 2 },
      answer,
    ];
    const predictions = service.predict(
      responses,
      [model],
      answer.userId,
      model.skillName,
    );
    expect(predictions.map((item) => item.orderId)).toEqual([1, 4]);
    expect(predictions[0].predictedCorrect).toBeCloseTo(0.5);
    expect(predictions[0].masteryAfterAnswer).toBeCloseTo(0.8);
    expect(predictions[0].masteryAfterLearning).toBeCloseTo(0.82);
    expect(predictions[1].masteryBefore).toBeCloseTo(0.82);
    expect(predictions[1].predictedCorrect).toBeCloseTo(0.692);
    expect(predictions[1].masteryAfterAnswer).toBeCloseTo(0.164 / 0.308);
  });

  it('starts each learner independently and restores global answer order', () => {
    const results = service.predictAll(
      [{ ...answer, orderId: 2, userId: 'other', correct: 0 }, answer],
      [model],
    );
    expect(results.map((item) => item.userId)).toEqual(['learner', 'other']);
    expect(results.map((item) => item.masteryBefore)).toEqual([0.5, 0.5]);
    expect(results[1].masteryAfterAnswer).toBeCloseTo(0.2);
  });

  it('rejects missing models and empty learner sequences', () => {
    expect(() =>
      service.predict([answer], [], answer.userId, model.skillName),
    ).toThrow(/No fitted model/);
    expect(() =>
      service.predict([answer], [model], 'other', model.skillName),
    ).toThrow(/No answers/);
  });

  it('rejects an impossible observation instead of returning an invalid mastery score', () => {
    expect(() =>
      service.updateMasteryAfterAnswer(0, 1, { ...parameters, guesses: 0 }),
    ).toThrow(/invalid probability/);
  });

  it('fits a separate bounded model per skill within the iteration limit', () => {
    const results = service.train(
      [
        answer,
        { ...answer, orderId: 2, correct: 0 },
        { ...answer, skillName: 'Geometry', orderId: 3 },
      ],
      parameters,
      3,
    );
    expect(results.map((item) => item.skillName).sort()).toEqual([
      'Algebra',
      'Geometry',
    ]);
    for (const result of results) {
      expect(result.iterations).toBeGreaterThan(0);
      expect(result.iterations).toBeLessThanOrEqual(3);
      expect(Number.isFinite(result.logLikelihood)).toBe(true);
      for (const value of Object.values(result.parameters)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it('rejects invalid training settings before fitting', () => {
    expect(() => service.train([answer], parameters, 0)).toThrow(
      /maxIterations/,
    );
    expect(() => service.train([answer], parameters, 1, -1)).toThrow(
      /tolerance/,
    );
    expect(() => service.train([answer], { ...parameters, learns: 0 })).toThrow(
      /learns/,
    );
    expect(() =>
      service.train([answer], { ...parameters, prior: 1.1 }),
    ).toThrow(/prior/);
  });

  it('gives tied scores half credit for AUC and treats 0.5 as a positive prediction', () => {
    const result = service.evaluatePredictions([
      prediction,
      { ...prediction, correct: 0 },
    ]);
    expect(result).toMatchObject({ count: 2, auc: 0.5, accuracy: 0.5 });
    expect(result.logLoss).toBeCloseTo(Math.log(2));
  });

  it('reports perfect ranking for separated classes and finite loss at probability endpoints', () => {
    const result = service.evaluatePredictions([
      { ...prediction, predictedCorrect: 1 },
      { ...prediction, predictedCorrect: 0, correct: 0 },
    ]);
    expect(result).toMatchObject({ count: 2, auc: 1, accuracy: 1 });
    expect(result.logLoss).toBeCloseTo(0);
  });

  it('reports no AUC for a single class and keeps loss finite for a confidently wrong prediction', () => {
    const result = service.evaluatePredictions([
      { ...prediction, predictedCorrect: 0 },
    ]);
    expect(result.auc).toBeNull();
    expect(result.accuracy).toBe(0);
    expect(Number.isFinite(result.logLoss)).toBe(true);
    expect(result.logLoss).toBeGreaterThan(30);
  });

  it.each([NaN, -0.01, 1.01])(
    'rejects an invalid predicted probability %p',
    (predictedCorrect) => {
      expect(() =>
        service.evaluatePredictions([{ ...prediction, predictedCorrect }]),
      ).toThrow(/probabilities/);
    },
  );
});
