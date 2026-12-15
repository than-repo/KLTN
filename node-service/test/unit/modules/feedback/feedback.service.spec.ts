import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CourseCertificationService } from 'src/features/assessments/services/course-certification.service';
import {
  FEEDBACK_REPOSITORY,
  type IFeedbackRepository,
} from 'src/features/feedback/interfaces/feedback.repository.interface';
import { FeedbackService } from 'src/features/feedback/services/feedback.service';

describe('FeedbackService', () => {
  const scope = { learnerId: 'learner', courseId: 'course' };
  const date = new Date('2026-12-14T09:00:00Z');
  const repository = {
    saveFeedback: jest.fn(),
    findPublicFeedback: jest.fn(),
    findPublicRatings: jest.fn(),
    findAdminFeedback: jest.fn(),
    setVisibility: jest.fn(),
  } satisfies jest.Mocked<IFeedbackRepository>;
  const certification = { getStatus: jest.fn() };
  let service: FeedbackService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        FeedbackService,
        { provide: FEEDBACK_REPOSITORY, useValue: repository },
        { provide: CourseCertificationService, useValue: certification },
      ],
    }).compile();
    service = module.get(FeedbackService);
  });

  it('returns the existing certificate response after saving feedback', async () => {
    const result = { status: 'ISSUED', certificate: { id: 'certificate' } };
    const input = { rating: 4 };
    repository.saveFeedback.mockResolvedValue(true);
    certification.getStatus.mockResolvedValue(result);

    await expect(service.submitFeedback(scope, input)).resolves.toBe(result);
    expect(repository.saveFeedback).toHaveBeenCalledWith(scope, input);
    expect(certification.getStatus).toHaveBeenCalledWith(scope);
  });

  it('preserves the certificate-not-found error for an ineligible learner', async () => {
    repository.saveFeedback.mockResolvedValue(false);

    await expect(service.submitFeedback(scope, { rating: 4 })).rejects.toThrow(
      new NotFoundException('Course certificate not found.'),
    );
    expect(certification.getStatus).not.toHaveBeenCalled();
  });

  it('exposes reviewer names only on identified entries and paginates reviews separately from ratings', async () => {
    repository.findPublicFeedback.mockResolvedValue({
      averageRating: 4,
      ratingCount: 5,
      total: 2,
      entries: [
        {
          rating: 3,
          comment: null,
          submittedAt: date,
          publication: 'ANONYMOUS',
          reviewerDisplayName: 'Unlisted name',
        },
        {
          rating: 5,
          comment: 'Loved the examples',
          submittedAt: date,
          publication: 'IDENTIFIED',
          reviewerDisplayName: 'Named learner',
        },
      ],
    });

    await expect(
      service.getPublicFeedback('nestjs-basics', { page: 1, limit: 2 }),
    ).resolves.toEqual({
      averageRating: 4,
      ratingCount: 5,
      meta: {
        page: 1,
        limit: 2,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
      data: [
        {
          rating: 3,
          comment: null,
          submittedAt: date,
          publication: 'ANONYMOUS',
          reviewer: null,
        },
        {
          rating: 5,
          comment: 'Loved the examples',
          submittedAt: date,
          publication: 'IDENTIFIED',
          reviewer: { displayName: 'Named learner' },
        },
      ],
    });
    expect(repository.findPublicFeedback).toHaveBeenCalledWith(
      'nestjs-basics',
      {
        offset: 0,
        limit: 2,
      },
    );
  });

  it('shows moderators the status of a private rating without exposing its comment', async () => {
    repository.findAdminFeedback.mockResolvedValue({
      total: 11,
      entries: [
        {
          learnerId: scope.learnerId,
          rating: 4,
          comment: 'Private comment',
          publication: 'PRIVATE',
          isHidden: true,
          submittedAt: date,
        },
      ],
    });

    const result = await service.getAdminFeedback(scope.courseId, {
      page: 2,
      limit: 10,
    });
    expect(result.data).toEqual([
      {
        learnerId: scope.learnerId,
        rating: 4,
        comment: null,
        publication: 'PRIVATE',
        visibility: 'HIDDEN',
        submittedAt: date,
      },
    ]);
    expect(repository.findAdminFeedback).toHaveBeenCalledWith(scope.courseId, {
      offset: 10,
      limit: 10,
    });
  });
});
