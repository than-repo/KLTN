import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ILearningProgressRepository } from '../../../../../src/features/learning/interfaces/learning-progress.repository.interface';
import { LearningProgressService } from '../../../../../src/features/learning/services/learning-progress.service';

describe(LearningProgressService.name, () => {
  const lastOpenedAt = new Date('2026-12-11T12:00:00Z');
  let repository: jest.Mocked<ILearningProgressRepository>;
  let service: LearningProgressService;

  beforeEach(() => {
    repository = {
      findEnrollmentId: jest.fn().mockResolvedValue('enrollment'),
      existsLesson: jest.fn().mockResolvedValue(true),
      findCourseLessons: jest.fn(),
      findLessonProgress: jest.fn(),
      savePlayback: jest.fn(),
      visit: jest.fn(),
    };
    service = new LearningProgressService(repository, {
      existsCourseForLearning: jest.fn().mockResolvedValue(true),
    });
  });

  it('summarizes completed lessons and finds the last visited lesson', async () => {
    repository.findCourseLessons.mockResolvedValue([
      {
        id: 'attained',
        isComplete: true,
        lastOpenedAt: null,
      },
      {
        id: 'partial',
        isComplete: false,
        lastOpenedAt,
      },
      {
        id: 'explicit',
        isComplete: true,
        lastOpenedAt: null,
      },
      { id: 'unopened', isComplete: false, lastOpenedAt: null },
    ]);

    await expect(
      service.getCourseProgress('learner', 'course'),
    ).resolves.toEqual({
      completedLessons: 2,
      totalLessons: 4,
      completedLessonIds: ['attained', 'explicit'],
      progressPercentage: 50,
      resumeLessonId: 'partial',
    });
  });

  it('returns zero progress for a course without lessons', async () => {
    repository.findCourseLessons.mockResolvedValue([]);
    await expect(
      service.getCourseProgress('learner', 'course'),
    ).resolves.toMatchObject({
      completedLessons: 0,
      totalLessons: 0,
      progressPercentage: 0,
      resumeLessonId: null,
    });
  });

  it('rejects visits without enrollment before attempting a write', async () => {
    repository.findEnrollmentId.mockResolvedValueOnce(null);
    await expect(
      service.visit('learner', 'course', 'lesson'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.visit).not.toHaveBeenCalled();
  });

  it('returns not found if the lesson is no longer visible when recording a visit', async () => {
    repository.visit.mockResolvedValueOnce('lesson');
    await expect(
      service.visit('learner', 'course', 'lesson'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns forbidden if playback access is revoked before the write', async () => {
    repository.savePlayback.mockResolvedValueOnce('enrollment');
    await expect(
      service.savePlayback('learner', 'course', 'lesson', {
        mediaId: 'video',
        mediaVersion: lastOpenedAt,
        positionSeconds: 42,
        expectedRevision: 0,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('reports a stale checkpoint as a conflict', async () => {
    repository.savePlayback.mockResolvedValueOnce('conflict');
    await expect(
      service.savePlayback('learner', 'course', 'lesson', {
        mediaId: 'video',
        mediaVersion: lastOpenedAt,
        positionSeconds: 42,
        expectedRevision: 0,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
