jest.mock(
  '../../../../../src/features/enrollments/services/enrollments.service',
  () => ({
    EnrollmentsService: class {},
  }),
);

import { ConfigService } from '@nestjs/config';
import type {
  AdaptiveAssessmentRecord,
  AdaptiveCourseRecord,
  LinkedLessonRecord,
} from '../../../../../src/features/adaptive-learning/interfaces/adaptive-learning-read.repository.interface';
import { UNASSESSED_SKILL } from '../../../../../src/features/adaptive-learning/interfaces/mastery-job.repository.interface';
import { AdaptiveLearningQueryService } from '../../../../../src/features/adaptive-learning/services/adaptive-learning-query.service';
import { MasteryClassificationService } from '../../../../../src/features/adaptive-learning/services/mastery-classification.service';

describe('Adaptive learning path', () => {
  const lastOkayAt = new Date('2026-12-02T00:00:00.000Z');
  const evaluatedAt = new Date('2026-12-04T00:00:00.000Z');
  const firstCompletedAt = new Date('2026-12-01T00:00:00.000Z');
  const revisitedAt = new Date('2026-12-05T00:00:00.000Z');
  const lesson = (
    id: string,
    lessonIndex: number,
    skillIds: string[],
    completedAt: Date | null = null,
  ): LinkedLessonRecord => ({
    id,
    title: id,
    sectionId: 'section',
    sectionTitle: 'Course section',
    sectionIndex: 1,
    lessonIndex,
    skillIds,
    firstCompletedAt: completedAt,
    lastCompletedAt: completedAt,
  });

  const course = (): AdaptiveCourseRecord => ({
    assessments: [],
    submittedAssessmentIds: new Set(),
    skills: [
      {
        id: 'untouched',
        canonicalName: 'Unassessed',
        parentId: null,
        classification: null,
      },
      {
        id: 'weak',
        canonicalName: 'Weak Skill',
        parentId: null,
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
        parentId: null,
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
      lesson('single', 1, ['weak']),
      lesson('shared', 2, ['weak', 'review']),
      lesson('familiar', 3, ['review'], firstCompletedAt),
    ],
  });
  const makeService = (data: AdaptiveCourseRecord) =>
    new AdaptiveLearningQueryService(
      { findCoursePath: jest.fn().mockResolvedValue(data) },
      { ensureClassification: jest.fn() },
      new MasteryClassificationService(new ConfigService()),
      { hasActiveEnrollment: jest.fn().mockResolvedValue(true) },
    );

  it('shows the first five visible lessons while mastery evidence is pending', async () => {
    const data = course();
    data.skills = data.skills.map((skill) => ({
      ...skill,
      classification: { ...UNASSESSED_SKILL, pendingAnswerCount: 2 },
    }));
    data.lessons = Array.from({ length: 6 }, (_, index) =>
      lesson(`lesson-${index + 1}`, index + 1, [], firstCompletedAt),
    );
    const path = await makeService(data).getCoursePath('learner', 'course');
    expect(path.mode).toBe('INITIAL');
    expect(path.nextLessons).toEqual(
      data.lessons.slice(0, 5).map(({ id, title }) => ({
        lessonId: id,
        title,
        relatedLessons: [],
      })),
    );
    expect(path.recommendations).toEqual([]);
  });

  it('groups selected lessons with their quizzes and keeps the other course quizzes accessible', async () => {
    const data = course();
    const shared = lesson('shared', 1, ['weak', 'review'], lastOkayAt);
    data.lessons = [shared, lesson('later', 2, ['untouched'])];
    data.assessments = [
      {
        id: 'attached',
        title: 'Attached quiz',
        afterLessonId: shared.id,
        isCertificateQuiz: false,
        availableFrom: null,
        availableUntil: null,
      },
      {
        id: 'later-quiz',
        title: 'Later quiz',
        afterLessonId: 'later',
        isCertificateQuiz: false,
        availableFrom: null,
        availableUntil: null,
      },
      {
        id: 'hidden-anchor',
        title: 'Unplaced quiz',
        afterLessonId: 'hidden',
        isCertificateQuiz: false,
        availableFrom: null,
        availableUntil: null,
      },
    ];

    const path = await makeService(data).getCoursePath('learner', 'course');
    expect(path.sections).toEqual([
      expect.objectContaining({
        id: shared.sectionId,
        lessons: [
          expect.objectContaining({
            id: shared.id,
            assessments: [expect.objectContaining({ id: 'attached' })],
          }),
        ],
      }),
    ]);
    expect(path.courseAssessments).toEqual([
      expect.objectContaining({ id: 'later-quiz' }),
      expect.objectContaining({ id: 'hidden-anchor', afterLessonId: null }),
    ]);
    expect(path.pendingAssessments).toEqual([]);
  });

  it('keeps the cumulative quiz pending when its completed lesson leaves the path', async () => {
    const data = course();
    const lesson3 = lesson('lesson-3', 3, []);
    data.lessons = [
      lesson('lesson-1', 1, []),
      lesson('lesson-2', 2, []),
      lesson3,
    ];
    data.skills = [];
    const combinationQuiz: AdaptiveAssessmentRecord = {
      id: 'combination-quiz',
      title: 'Lessons 1–3',
      afterLessonId: lesson3.id,
      isCertificateQuiz: false,
      availableFrom: null,
      availableUntil: null,
    };
    data.assessments = [combinationQuiz];
    const service = makeService(data);

    const before = await service.getCoursePath('learner', 'course');
    expect(before.sections[0].lessons[2].assessments).toEqual([
      combinationQuiz,
    ]);
    expect(before.pendingAssessments).toEqual([]);

    lesson3.firstCompletedAt = firstCompletedAt;
    lesson3.lastCompletedAt = firstCompletedAt;
    const completed = await service.getCoursePath('learner', 'course');
    expect(completed.sections[0].lessons.map(({ id }) => id)).toEqual([
      'lesson-1',
      'lesson-2',
    ]);
    expect(completed.pendingAssessments).toEqual([combinationQuiz]);
    expect(completed.courseAssessments).toEqual([combinationQuiz]);

    data.submittedAssessmentIds = new Set([combinationQuiz.id]);
    const submitted = await service.getCoursePath('learner', 'course');
    expect(submitted.pendingAssessments).toEqual([]);
    expect(submitted.courseAssessments).toEqual([combinationQuiz]);
  });

  it('qualifies an off-path quiz only after every linked skill has reached mastery', async () => {
    const data = course();
    data.lessons = [
      lesson('mastered', 1, ['review']),
      lesson(
        'partially-mastered',
        2,
        ['review', 'untouched'],
        firstCompletedAt,
      ),
    ];
    data.assessments = data.lessons.map(({ id }) => ({
      id: `${id}-quiz`,
      title: `${id} quiz`,
      afterLessonId: id,
      isCertificateQuiz: false,
      availableFrom: null,
      availableUntil: null,
    }));
    const reviewSkill = data.skills.find(({ id }) => id === 'review');
    if (!reviewSkill?.classification)
      throw new Error('Expected a reviewed skill');
    reviewSkill.classification.status = 'OKAY';
    reviewSkill.classification.evaluatedMastery = 0.8;

    const path = await makeService(data).getCoursePath('learner', 'course');
    expect(path.pendingAssessments.map(({ id }) => id)).toEqual([
      'mastered-quiz',
    ]);
    expect(path.courseAssessments.map(({ id }) => id)).toEqual([
      'mastered-quiz',
      'partially-mastered-quiz',
    ]);
  });

  it('offers lessons without skills until the learner explicitly finishes them', async () => {
    const data = course();
    const unlinked = lesson('unlinked', 1, []);
    data.lessons = [unlinked, lesson('later', 2, ['untouched'])];
    const service = makeService(data);

    expect(
      (await service.getCoursePath('learner', 'course')).sections[0].lessons,
    ).toEqual([expect.objectContaining({ id: unlinked.id })]);
    unlinked.firstCompletedAt = revisitedAt;
    expect((await service.getCoursePath('learner', 'course')).sections).toEqual(
      [],
    );
  });

  it('removes only the review reason after completing a shared recommendation', async () => {
    const data = course();
    const shared = lesson('shared', 1, ['weak', 'review'], lastOkayAt);
    data.lessons = [shared, lesson('weak-alternative', 2, ['weak'])];
    const service = makeService(data);
    const path = await service.getCoursePath('learner', 'course');
    expect(path.mode).toBe('ADAPTIVE');
    expect(path.nextLessons).toEqual([]);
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

    shared.lastCompletedAt = revisitedAt;
    const after = await service.getCoursePath('learner', 'course');
    expect(after.recommendations).toEqual([
      expect.objectContaining({
        lessonId: 'shared',
        reasons: [expect.objectContaining({ action: 'BUILD_SKILL' })],
      }),
    ]);
    expect(after.review).toEqual(path.review);
    expect(after.recommendationGaps).toEqual([
      { skillId: 'review', reason: 'AWAITING_EVIDENCE' },
    ]);
  });

  it('starts with familiar content for review and moves on when it is revisited', async () => {
    const data = course();
    data.skills = data.skills.filter(({ id }) => id !== 'weak');
    data.lessons = [
      lesson('unfinished', 1, ['review']),
      lesson('completed-since-mastery', 2, ['review'], evaluatedAt),
      lesson('familiar', 3, ['review'], lastOkayAt),
    ];
    const service = makeService(data);
    const before = await service.getCoursePath('learner', 'course');
    expect(before.recommendations[0]).toMatchObject({
      lessonId: 'familiar',
      firstCompletedAt: lastOkayAt,
    });

    data.lessons[2].lastCompletedAt = revisitedAt;
    const after = await service.getCoursePath('learner', 'course');
    expect(after.recommendations[0].lessonId).toBe('completed-since-mastery');
    expect(after.review).toEqual(before.review);
    expect(after.nextLessons).toEqual([]);
  });

  it('holds progression for a weak skill even when it has no linked lesson', async () => {
    const data = course();
    data.lessons = [lesson('next', 1, ['untouched'])];
    const path = await makeService(data).getCoursePath('learner', 'course');
    expect(path.nextLessons).toEqual([]);
    expect(path.recommendationGaps).toEqual([
      { skillId: 'weak', reason: 'NO_LINKED_LESSON' },
      { skillId: 'review', reason: 'NO_LINKED_LESSON' },
    ]);
  });

  it('offers the next lesson with all earlier mastered matches in both directions', async () => {
    const data = course();
    const practiced = data.skills[2];
    data.skills = [
      { ...data.skills[0], parentId: 'parent' },
      { ...practiced, id: 'parent' },
      { ...practiced, id: 'child', parentId: 'untouched' },
    ];
    data.lessons = [
      lesson('untagged', 1, []),
      lesson('parent-lesson', 2, ['parent']),
      lesson('both-links', 3, ['parent', 'child']),
      lesson('next', 4, ['untouched', 'parent'], revisitedAt),
      lesson('later', 5, ['child']),
    ];
    const service = makeService(data);
    const path = await service.getCoursePath('learner', 'course');
    const parentLink = {
      nextSkillId: 'untouched',
      relatedSkillId: 'parent',
      relationship: 'PARENT',
    };
    expect(path.nextLessons).toEqual([
      {
        lessonId: 'next',
        title: 'next',
        relatedLessons: [
          {
            lessonId: 'parent-lesson',
            title: 'parent-lesson',
            skillLinks: [parentLink],
          },
          {
            lessonId: 'both-links',
            title: 'both-links',
            skillLinks: [
              parentLink,
              {
                nextSkillId: 'untouched',
                relatedSkillId: 'child',
                relationship: 'CHILD',
              },
            ],
          },
        ],
      },
    ]);
    expect(path.review).toHaveLength(2);

    data.lessons[1].skillIds = [];
    const afterDetach = await service.getCoursePath('learner', 'course');
    expect(
      afterDetach.nextLessons[0].relatedLessons.map(({ lessonId }) => lessonId),
    ).toEqual(['both-links']);
  });

  it('can offer the same lesson for progression and review, and clears review after mastery', async () => {
    const data = course();
    data.skills = data.skills.filter(({ id }) => id !== 'weak');
    data.lessons = [lesson('next', 1, ['review', 'untouched'])];
    const service = makeService(data);
    const path = await service.getCoursePath('learner', 'course');
    expect(path.nextLessons[0].lessonId).toBe('next');
    expect(path.recommendations[0].lessonId).toBe('next');

    const mastery = {
      ...UNASSESSED_SKILL,
      status: 'OKAY' as const,
      evaluatedAt,
      evaluatedMastery: 0.8,
      lastOkayAt: evaluatedAt,
      lastOkayMastery: 0.8,
    };
    data.skills = data.skills.map((skill) => ({
      ...skill,
      classification: mastery,
    }));
    data.lessons.push(lesson('same-mastered-skill', 2, ['review']));
    const mastered = await service.getCoursePath('learner', 'course');
    expect(mastered.recommendations).toEqual([]);
    expect(mastered.nextLessons).toEqual([]);
  });
});
