jest.mock('../../enrollments/services/enrollments.service', () => ({
  EnrollmentsService: class {},
}));

import { ConfigService } from '@nestjs/config';
import type { AdaptiveCourseRecord } from '../interfaces/adaptive-learning-read.repository.interface';
import { UNASSESSED_SKILL } from '../interfaces/mastery-job.repository.interface';
import { AdaptiveLearningQueryService } from './adaptive-learning-query.service';
import { MasteryClassificationService } from './mastery-classification.service';

describe('Adaptive learning path', () => {
  const lastOkayAt = new Date('2026-12-02T00:00:00.000Z');
  const evaluatedAt = new Date('2026-12-04T00:00:00.000Z');
  const firstCompletedAt = new Date('2026-12-01T00:00:00.000Z');
  const revisitedAt = new Date('2026-12-05T00:00:00.000Z');
  const course = (): AdaptiveCourseRecord => ({
    skills: [
      { id: 'untouched', canonicalName: 'Unassessed', classification: null },
      {
        id: 'weak',
        canonicalName: 'Weak Skill',
        classification: {
          ...UNASSESSED_SKILL,
          status: 'WEAK',
          evaluatedAt,
          evaluatedMastery: 0.4,
        },
      },
      {
        id: 'review',
        canonicalName: 'Review Skill',
        classification: {
          ...UNASSESSED_SKILL,
          status: 'REVIEW',
          evaluatedAt,
          evaluatedMastery: 0.6,
          lastOkayAt,
          lastOkayMastery: 0.8,
        },
      },
    ],
    lessons: [
      {
        id: 'single',
        title: 'One skill',
        sectionIndex: 1,
        lessonIndex: 1,
        skillIds: ['weak'],
        firstCompletedAt: null,
        lastCompletedAt: null,
      },
      {
        id: 'shared',
        title: 'Two skills',
        sectionIndex: 1,
        lessonIndex: 2,
        skillIds: ['weak', 'review'],
        firstCompletedAt: null,
        lastCompletedAt: null,
      },
      {
        id: 'familiar',
        title: 'Review lesson',
        sectionIndex: 1,
        lessonIndex: 3,
        skillIds: ['review'],
        firstCompletedAt,
        lastCompletedAt: firstCompletedAt,
      },
    ],
  });
  const makeService = (data: AdaptiveCourseRecord) =>
    new AdaptiveLearningQueryService(
      { findCoursePath: jest.fn().mockResolvedValue(data) },
      { ensureClassification: jest.fn() },
      new MasteryClassificationService(new ConfigService()),
      { hasActiveEnrollment: jest.fn().mockResolvedValue(true) },
    );

  it('starts with the largest gap and gives a shared lesson one place in the path', async () => {
    const path = await makeService(course()).getCoursePath('learner', 'course');
    expect(path.masteryMap[0].status).toBe('UNASSESSED');
    expect(path.weakness.map(({ skillId }) => skillId)).toEqual(['weak']);
    expect(path.review.map(({ skillId }) => skillId)).toEqual(['review']);
    expect(path.recommendations).toEqual([
      expect.objectContaining({
        lessonId: 'shared',
        primarySkillId: 'weak',
        reasons: [
          expect.objectContaining({ action: 'BUILD_SKILL' }),
          expect.objectContaining({ action: 'REFRESH_SKILL' }),
        ],
      }),
    ]);
  });

  it('starts with familiar content for review and moves on when it is revisited', async () => {
    const data = course();
    data.skills = data.skills.filter(({ id }) => id !== 'weak');
    const service = makeService(data);
    const before = await service.getCoursePath('learner', 'course');
    expect(before.recommendations[0]).toMatchObject({
      lessonId: 'familiar',
      firstCompletedAt,
    });

    data.lessons[2].lastCompletedAt = revisitedAt;
    const after = await service.getCoursePath('learner', 'course');
    expect(after.recommendations[0].lessonId).toBe('shared');
    expect(after.review).toEqual(before.review);
  });
});
