import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { setTimeout as wait } from 'node:timers/promises';
import { EnrollmentsService } from '../../enrollments/services/enrollments.service';
import type { AdaptiveAttemptPathResponse } from '../dtos/adaptive-attempt-path.dto';
import type { IAdaptiveAttemptReadRepository } from '../interfaces/adaptive-learning-read.repository.interface';
import { ADAPTIVE_LEARNING_READ_REPOSITORY } from '../repositories/adaptive-learning-read.repository.token';
import { AdaptiveLearningQueryService } from './adaptive-learning-query.service';

const WAIT_LIMIT_MS = 3_000;
const CHECK_INTERVAL_MS = 250;

@Injectable()
export class AdaptiveAttemptPathService {
  constructor(
    @Inject(ADAPTIVE_LEARNING_READ_REPOSITORY)
    private readonly repository: IAdaptiveAttemptReadRepository,
    @Inject(EnrollmentsService)
    private readonly enrollments: Pick<
      EnrollmentsService,
      'hasActiveEnrollment'
    >,
    @Inject(AdaptiveLearningQueryService)
    private readonly adaptiveLearning: Pick<
      AdaptiveLearningQueryService,
      'getCoursePath'
    >,
  ) {}

  async getAttemptPath(
    learnerId: string,
    courseId: string,
    attemptId: string,
    signal: AbortSignal,
  ): Promise<AdaptiveAttemptPathResponse> {
    signal.throwIfAborted();
    if (!(await this.enrollments.hasActiveEnrollment(learnerId, courseId))) {
      throw new ForbiddenException('YOU_ARE_NOT_ENROLLED_IN_THIS_COURSE');
    }

    const queue = { learnerId, courseId };
    const deadline = performance.now() + WAIT_LIMIT_MS;
    while (true) {
      signal.throwIfAborted();
      const status = await this.repository.findAttemptMasteryStatus(
        queue,
        attemptId,
      );
      signal.throwIfAborted();

      if (status === null) throw new NotFoundException('Attempt not found');
      if (status === 'INELIGIBLE') {
        throw new BadRequestException(
          'Mastery updates require a graded quiz attempt',
        );
      }
      if (status === 'COMPLETED') {
        const path = await this.adaptiveLearning.getCoursePath(
          learnerId,
          courseId,
        );
        return { attemptId, status, path };
      }
      if (status === 'FAILED') return { attemptId, status };

      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        return {
          attemptId,
          status: status === 'PENDING' ? 'PENDING' : 'UNAVAILABLE',
        };
      }
      await wait(Math.min(CHECK_INTERVAL_MS, remaining), undefined, { signal });
    }
  }
}
