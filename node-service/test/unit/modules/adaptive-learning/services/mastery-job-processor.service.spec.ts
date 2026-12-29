import type {
  IMasteryJobRepository,
  MasteryEvidenceAnswer,
} from 'src/features/adaptive-learning/interfaces/mastery-job.repository.interface';
import type { MasteryClassificationService } from 'src/features/adaptive-learning/services/mastery-classification.service';
import { MasteryJobProcessorService } from 'src/features/adaptive-learning/services/mastery-job-processor.service';
import type { BktAssessmentService } from 'src/features/bkt/services/bkt-assessment.service';

const queue = { learnerId: 'learner', courseId: 'course' };
const answers: MasteryEvidenceAnswer[] = [
  { skillId: 'id', skillName: 'Algebra', orderId: 2, correct: 0 },
  { skillId: 'id', skillName: 'Algebra', orderId: 4, correct: 1 },
];
const parameters = { prior: 0.4, learns: 0.15, guesses: 0.05, slips: 0.2 };
const result = {
  parameters,
  predictions: [],
  masteryAfter: 0.65,
  usedFallback: false,
};

function setup() {
  const repository: jest.Mocked<Pick<IMasteryJobRepository, 'process'>> = {
    process: jest.fn().mockResolvedValue(undefined),
  };
  const policy = {
    key: 'test',
    evaluate: jest.fn(),
  } as unknown as MasteryClassificationService;
  const bkt: jest.Mocked<Pick<BktAssessmentService, 'processAssessment'>> = {
    processAssessment: jest.fn().mockReturnValue(result),
  };
  const service = new MasteryJobProcessorService(
    repository as unknown as IMasteryJobRepository,
    policy,
    bkt as unknown as BktAssessmentService,
  );
  return { repository, policy, bkt, service };
}

describe('MasteryJobProcessorService', () => {
  it('passes the queue and policy to the repository and initializes mastery from ordered answers', async () => {
    const { service, repository, policy, bkt } = setup();
    await service.process(queue, 'attempt');
    expect(repository.process).toHaveBeenCalledWith(
      queue,
      'attempt',
      policy,
      expect.any(Function),
    );
    const calculate = repository.process.mock.calls[0][3];
    expect(calculate(answers, queue.learnerId, null)).toBe(result);
    expect(bkt.processAssessment).toHaveBeenCalledWith({
      parameters: { prior: 0.2, learns: 0.1, guesses: 0.2, slips: 0.1 },
      answers: [
        { userId: 'learner', skillName: 'Algebra', orderId: 2, correct: 0 },
        { userId: 'learner', skillName: 'Algebra', orderId: 4, correct: 1 },
      ],
      previousMastery: undefined,
      adaptiveMastery: { rollingAccuracy: undefined },
    });
  });

  it.each([0, 0.8, null])(
    'resumes saved mastery with rolling accuracy %p',
    async (rollingAccuracy) => {
      const { service, repository, bkt } = setup();
      await service.process(queue, 'attempt');
      const calculate = repository.process.mock.calls[0][3];
      calculate(answers, queue.learnerId, {
        parameters,
        masteryScore: 0.55,
        rollingAccuracy,
      });
      expect(bkt.processAssessment.mock.calls[0][0]).toMatchObject({
        parameters,
        previousMastery: 0.55,
        adaptiveMastery: { rollingAccuracy: rollingAccuracy ?? undefined },
      });
    },
  );

  it('propagates repository failures to the worker', async () => {
    const { service, repository, bkt } = setup();
    const error = new Error('Processing failed');
    repository.process.mockRejectedValue(error);
    await expect(service.process(queue, 'attempt')).rejects.toBe(error);
    expect(bkt.processAssessment).not.toHaveBeenCalled();
  });
});
