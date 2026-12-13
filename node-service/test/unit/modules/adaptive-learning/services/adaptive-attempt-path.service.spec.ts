jest.mock(
  '../../../../../src/features/enrollments/services/enrollments.service',
  () => ({
    EnrollmentsService: class {},
  }),
);

import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AdaptiveLearningPathDto } from '../../../../../src/features/adaptive-learning/dtos/adaptive-learning-path.dto';
import type { IAdaptiveAttemptReadRepository } from '../../../../../src/features/adaptive-learning/interfaces/adaptive-learning-read.repository.interface';
import { AdaptiveAttemptPathService } from '../../../../../src/features/adaptive-learning/services/adaptive-attempt-path.service';

describe(AdaptiveAttemptPathService.name, () => {
  const learnerId = 'learner';
  const courseId = 'course';
  const attemptId = 'attempt';
  const path: AdaptiveLearningPathDto = {
    mode: 'INITIAL',
    sections: [],
    courseAssessments: [],
    pendingAssessments: [],
    masteryMap: [],
    weakness: [],
    review: [],
    nextLessons: [],
    recommendations: [],
    recommendationGaps: [],
  };

  function setup() {
    const findAttemptMasteryStatus = jest.fn<
      ReturnType<IAdaptiveAttemptReadRepository['findAttemptMasteryStatus']>,
      Parameters<IAdaptiveAttemptReadRepository['findAttemptMasteryStatus']>
    >();
    const getCoursePath = jest.fn().mockResolvedValue(path);
    const hasActiveEnrollment = jest.fn().mockResolvedValue(true);
    const cancellation = new AbortController();
    const service = new AdaptiveAttemptPathService(
      { findAttemptMasteryStatus },
      { hasActiveEnrollment },
      { getCoursePath },
    );
    return {
      findAttemptMasteryStatus,
      getCoursePath,
      hasActiveEnrollment,
      cancellation,
      request: () =>
        service.getAttemptPath(
          learnerId,
          courseId,
          attemptId,
          cancellation.signal,
        ),
    };
  }

  it('returns the current path immediately for a completed job', async () => {
    const { findAttemptMasteryStatus, getCoursePath, request } = setup();
    findAttemptMasteryStatus.mockResolvedValue('COMPLETED');
    await expect(request()).resolves.toEqual({
      attemptId,
      status: 'COMPLETED',
      path,
    });
    expect(findAttemptMasteryStatus).toHaveBeenCalledWith(
      { learnerId, courseId },
      attemptId,
    );
    expect(findAttemptMasteryStatus).toHaveBeenCalledTimes(1);
    expect(getCoursePath).toHaveBeenCalledWith(learnerId, courseId);
  });

  it('waits for job assignment and completion before reading the path', async () => {
    const { findAttemptMasteryStatus, getCoursePath, request } = setup();
    findAttemptMasteryStatus
      .mockResolvedValueOnce('NOT_QUEUED')
      .mockResolvedValueOnce('PENDING')
      .mockResolvedValue('COMPLETED');
    await expect(request()).resolves.toEqual({
      attemptId,
      status: 'COMPLETED',
      path,
    });
    expect(findAttemptMasteryStatus).toHaveBeenCalledTimes(3);
    expect(getCoursePath).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['PENDING', 'PENDING'],
    ['NOT_QUEUED', 'UNAVAILABLE'],
  ] as const)(
    'times out from %s with %s and no path',
    async (jobStatus, responseStatus) => {
      const { findAttemptMasteryStatus, getCoursePath, request } = setup();
      findAttemptMasteryStatus.mockResolvedValue(jobStatus);
      const started = performance.now();
      await expect(request()).resolves.toEqual({
        attemptId,
        status: responseStatus,
      });
      expect(performance.now() - started).toBeGreaterThanOrEqual(3_000);
      expect(getCoursePath).not.toHaveBeenCalled();
    },
    8_000,
  );

  it('returns a failed job without loading the path', async () => {
    const { findAttemptMasteryStatus, getCoursePath, request } = setup();
    findAttemptMasteryStatus.mockResolvedValue('FAILED');
    await expect(request()).resolves.toEqual({ attemptId, status: 'FAILED' });
    expect(findAttemptMasteryStatus).toHaveBeenCalledTimes(1);
    expect(getCoursePath).not.toHaveBeenCalled();
  });

  it('stops checking the job when the request is cancelled', async () => {
    const { cancellation, findAttemptMasteryStatus, getCoursePath, request } =
      setup();
    findAttemptMasteryStatus.mockResolvedValue('PENDING');
    const result = request();
    const cancelled = expect(result).rejects.toMatchObject({
      name: 'AbortError',
    });
    await Promise.resolve();
    await Promise.resolve();
    cancellation.abort();
    await cancelled;
    expect(findAttemptMasteryStatus).toHaveBeenCalledTimes(1);
    expect(getCoursePath).not.toHaveBeenCalled();
  });

  it('rejects learners without an active enrollment before checking the attempt', async () => {
    const { findAttemptMasteryStatus, hasActiveEnrollment, request } = setup();
    hasActiveEnrollment.mockResolvedValue(false);
    await expect(request()).rejects.toBeInstanceOf(ForbiddenException);
    expect(findAttemptMasteryStatus).not.toHaveBeenCalled();
  });

  it('rejects an attempt outside the visible course or learner scope', async () => {
    const { findAttemptMasteryStatus, getCoursePath, request } = setup();
    findAttemptMasteryStatus.mockResolvedValue(null);
    await expect(request()).rejects.toBeInstanceOf(NotFoundException);
    expect(getCoursePath).not.toHaveBeenCalled();
  });

  it('rejects attempts that are not graded quizzes', async () => {
    const { findAttemptMasteryStatus, getCoursePath, request } = setup();
    findAttemptMasteryStatus.mockResolvedValue('INELIGIBLE');
    await expect(request()).rejects.toBeInstanceOf(BadRequestException);
    expect(getCoursePath).not.toHaveBeenCalled();
  });
});
