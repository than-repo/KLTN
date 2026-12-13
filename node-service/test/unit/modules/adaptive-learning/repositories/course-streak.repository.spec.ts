jest.mock(
  'generated/prisma/client',
  () => ({
    Prisma: { TransactionIsolationLevel: { ReadCommitted: 'ReadCommitted' } },
  }),
  { virtual: true },
);

jest.mock(
  'src/core/database/prisma.service',
  () => ({ PrismaService: class {} }),
  { virtual: true },
);

import { CourseStreakRepository } from '../../../../../src/features/adaptive-learning/repositories/course-streak.repository';

describe(CourseStreakRepository.name, () => {
  const scope = { learnerId: 'learner', courseId: 'course' };
  const today = new Date('2026-12-13T00:00:00.000Z');

  function setup() {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'enrollment' }]),
      enrollment: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enrollment' }),
      },
      course: {
        findFirst: jest.fn().mockResolvedValue({ id: scope.courseId }),
      },
      lesson: { findFirst: jest.fn().mockResolvedValue({ id: 'lesson' }) },
      learnerCourseStudyDay: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        upsert: jest.fn(),
        update: jest.fn(),
      },
    };
    const prisma = {
      $transaction: (run: (transaction: typeof tx) => unknown) => run(tx),
    };
    return {
      tx,
      repository: new CourseStreakRepository(
        prisma as unknown as ConstructorParameters<
          typeof CourseStreakRepository
        >[0],
      ),
    };
  }

  it('reads streak history scoped to the enrolled learner and course', async () => {
    const { tx, repository } = setup();
    await repository.findStudyDays(scope, today, 300_000);
    expect(tx.learnerCourseStudyDay.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...scope,
          activityDate: { lte: today },
          OR: [
            { activityDate: today },
            { activeMilliseconds: { gte: 300_000 } },
          ],
        },
      }),
    );

    tx.enrollment.findFirst.mockResolvedValueOnce(null);
    await expect(
      repository.findStudyDays(
        { ...scope, courseId: 'other-course' },
        today,
        300_000,
      ),
    ).resolves.toBe('enrollment');
    expect(tx.learnerCourseStudyDay.findMany).toHaveBeenCalledTimes(1);
  });

  it('checks the enrolled learner and eligible lesson before accepting a heartbeat', async () => {
    const { tx, repository } = setup();
    const decide = jest.fn(() => ({
      today: {
        activityDate: today,
        activeMilliseconds: 0,
        heartbeatAt: today,
        heartbeatCursor: 'cursor',
      },
    }));
    tx.lesson.findFirst.mockResolvedValueOnce(null);
    await expect(
      repository.writeHeartbeat(scope, 'unavailable-lesson', decide),
    ).resolves.toBe('lesson');
    expect(tx.$queryRaw).toHaveBeenCalledWith(
      expect.any(Array),
      scope.learnerId,
      scope.courseId,
    );
    expect(tx.lesson.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'unavailable-lesson',
        isActive: true,
        deletedAt: null,
        section: {
          courseId: scope.courseId,
          isActive: true,
          deletedAt: null,
          course: {
            id: scope.courseId,
            status: 'PUBLISHED',
            isActive: true,
            deletedAt: null,
          },
        },
        files: { some: { deletedAt: null } },
      },
      select: { id: true },
    });
    expect(decide).not.toHaveBeenCalled();
    expect(tx.learnerCourseStudyDay.upsert).not.toHaveBeenCalled();

    await expect(
      repository.writeHeartbeat(scope, 'lesson', decide),
    ).resolves.toMatchObject({ activityDate: today });
    expect(tx.learnerCourseStudyDay.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          learnerId_courseId_activityDate: { ...scope, activityDate: today },
        },
      }),
    );
  });
});
