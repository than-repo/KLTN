import { Inject, Injectable } from '@nestjs/common';
import type { BktParameters } from '../../bkt/bkt.interfaces';
import { BktAssessmentService } from '../../bkt/services/bkt-assessment.service';
import type {
  IMasteryJobRepository,
  MasteryQueueKey,
} from '../interfaces/mastery-job.repository.interface';
import { MASTERY_JOB_REPOSITORY } from '../repositories/mastery-job.repository.token';
import { MasteryClassificationService } from './mastery-classification.service';

const INITIAL_PARAMETERS: BktParameters = {
  prior: 0.2,
  learns: 0.1,
  guesses: 0.2,
  slips: 0.1,
};

@Injectable()
export class MasteryJobProcessorService {
  constructor(
    @Inject(MASTERY_JOB_REPOSITORY)
    private readonly repository: IMasteryJobRepository,
    private readonly classification: MasteryClassificationService,
    private readonly bkt: BktAssessmentService,
  ) {}

  process(queue: MasteryQueueKey, attemptId: string): Promise<void> {
    return this.repository.process(
      queue,
      attemptId,
      this.classification,
      (answers, userId, previous) =>
        this.bkt.processAssessment({
          parameters: previous?.parameters ?? INITIAL_PARAMETERS,
          answers: answers.map(({ skillName, orderId, correct }) => ({
            userId,
            skillName,
            orderId,
            correct,
          })),
          previousMastery: previous?.masteryScore,
          adaptiveMastery: {
            rollingAccuracy: previous?.rollingAccuracy ?? undefined,
          },
        }),
    );
  }
}
