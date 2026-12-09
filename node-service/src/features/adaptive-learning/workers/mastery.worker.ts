import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type {
  IMasteryJobRepository,
  MasteryQueueKey,
} from '../interfaces/mastery-job.repository.interface';
import { MASTERY_JOB_REPOSITORY } from '../repositories/mastery-job.repository.token';
import { MasteryJobProcessorService } from '../services/mastery-job-processor.service';

@Injectable()
export class MasteryWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(MasteryWorker.name);
  private readonly running = new Map<string, { wakeRequested: boolean }>();

  constructor(
    @Inject(MASTERY_JOB_REPOSITORY)
    private readonly repository: IMasteryJobRepository,
    private readonly processor: MasteryJobProcessorService,
  ) {}

  onApplicationBootstrap(): void {
    void this.resumePendingQueues();
  }

  @Cron(CronExpression.EVERY_5_SECONDS, { waitForCompletion: true })
  async resumePendingQueues(): Promise<void> {
    try {
      const queues = await this.repository.findRunnableQueues(50);
      for (const queue of queues) this.wake(queue);
    } catch (error) {
      this.logger.error(
        'Could not resume pending mastery jobs.',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  wake(queue: MasteryQueueKey): void {
    const key = JSON.stringify([queue.learnerId, queue.courseId]);
    const running = this.running.get(key);
    if (running) {
      running.wakeRequested = true;
      return;
    }
    const state = { wakeRequested: false };
    this.running.set(key, state);
    void this.drain(queue, key, state);
  }

  private async drain(
    queue: MasteryQueueKey,
    key: string,
    state: { wakeRequested: boolean },
  ): Promise<void> {
    try {
      while (true) {
        state.wakeRequested = false;
        const head = await this.repository.findPendingHead(queue);
        if (!head) {
          if (state.wakeRequested) continue;
          return;
        }
        if (!(await this.processWithRetry(queue, head))) return;
      }
    } catch (error) {
      this.logger.error(
        'Could not drain mastery queue.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running.delete(key);
    }
  }

  private async processWithRetry(
    queue: MasteryQueueKey,
    attemptId: string,
  ): Promise<boolean> {
    for (const retry of [false, true]) {
      try {
        await this.processor.process(queue, attemptId);
        return true;
      } catch (error) {
        if (!retry) continue;
        if (await this.repository.fail(attemptId)) {
          this.logger.error(
            `Mastery processing failed for attempt ${attemptId}.`,
            error instanceof Error ? error.stack : undefined,
          );
          return false;
        }
      }
    }
    return true;
  }
}
