jest.mock(
  'generated/prisma/client',
  () => ({
    Prisma: { TransactionIsolationLevel: { RepeatableRead: 'RepeatableRead' } },
  }),
  { virtual: true },
);

jest.mock(
  'src/core/database/prisma.service',
  () => ({ PrismaService: class {} }),
  { virtual: true },
);

import type { Prisma } from 'generated/prisma/client';
import { AdaptiveLearningReadRepository } from '../../../../../src/features/adaptive-learning/repositories/adaptive-learning-read.repository';

describe(AdaptiveLearningReadRepository.name, () => {
  it('reads only submitted attempts for the learner and keeps them out of quiz summaries', async () => {
    const quiz = {
      id: 'cumulative',
      title: 'Lessons 1–3',
      afterLessonId: 'lesson-3',
      isCertificateQuiz: false,
      availableFrom: null,
      availableUntil: null,
    };
    const findMany = jest
      .fn<
        Promise<Array<typeof quiz & { attempts: { id: string }[] }>>,
        [Prisma.AssessmentFindManyArgs]
      >()
      .mockResolvedValueOnce([{ ...quiz, attempts: [] }])
      .mockResolvedValueOnce([
        { ...quiz, attempts: [{ id: 'submitted-attempt' }] },
      ]);
    const tx = {
      course: { findFirst: jest.fn().mockResolvedValue({ skills: [] }) },
      lesson: { findMany: jest.fn().mockResolvedValue([]) },
      assessment: { findMany },
    };
    const prisma = {
      $transaction: (run: (client: typeof tx) => unknown) => run(tx),
    };
    const repository = new AdaptiveLearningReadRepository(
      prisma as unknown as ConstructorParameters<
        typeof AdaptiveLearningReadRepository
      >[0],
    );

    const first = await repository.findCoursePath({
      learnerId: 'learner-1',
      courseId: 'course',
    });
    const second = await repository.findCoursePath({
      learnerId: 'learner-2',
      courseId: 'course',
    });

    expect(findMany).toHaveBeenCalledTimes(2);
    findMany.mock.calls.forEach(([query], index) => {
      expect(query.where).toEqual({
        courseId: 'course',
        type: 'QUIZ',
        status: 'PUBLISHED',
        isActive: true,
        deletedAt: null,
      });
      expect(query.select?.attempts).toEqual({
        where: {
          learnerId: `learner-${index + 1}`,
          submittedAt: { not: null },
        },
        select: { id: true },
        take: 1,
      });
    });
    expect(first?.submittedAssessmentIds).toEqual(new Set());
    expect(second?.submittedAssessmentIds).toEqual(new Set([quiz.id]));
    expect(first?.assessments).toEqual([quiz]);
    expect(second?.assessments).toEqual([quiz]);
  });
});
