import { Inject, Injectable } from '@nestjs/common';
import type { IMasteryJobRepository } from '../interfaces/mastery-job.repository.interface';
import { MASTERY_JOB_REPOSITORY } from '../repositories/mastery-job.repository.token';
import { MasteryWorker } from '../workers/mastery.worker';

@Injectable()
export class MasteryJobAssignmentService {
  constructor(
    @Inject(MASTERY_JOB_REPOSITORY)
    private readonly repository: IMasteryJobRepository,
    private readonly worker: MasteryWorker,
  ) {}

  async assign(attemptId: string): Promise<void> {
    const queue = await this.repository.assign(attemptId);
    if (queue) this.worker.wake(queue);
  }
}
