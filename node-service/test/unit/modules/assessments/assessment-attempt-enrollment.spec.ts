jest.mock(
  'generated/prisma/client',
  () => ({
    Prisma: { TransactionIsolationLevel: { ReadCommitted: 'ReadCommitted' } },
  }),
  { virtual: true },
);
jest.mock(
  'generated/prisma/enums',
  () =>
    jest.requireActual<typeof import('../../../../generated/prisma/enums')>(
      '../../../../generated/prisma/enums',
    ),
  { virtual: true },
);
jest.mock('../../../../src/core/database/prisma.service', () => ({
  PrismaService: class {},
}));

import { EnrollmentStatus } from 'generated/prisma/enums';
import { AttemptRepository } from '../../../../src/features/assessments/repositories/attempt.repository';

describe('Assessment attempt enrollment lock', () => {
  const scope = {
    courseId: 'course',
    assessmentId: 'assessment',
    learnerId: 'learner',
  };

  function setup(enrollments: { id: string }[]) {
    const queryRaw = jest
      .fn<Promise<{ id: string }[]>, [TemplateStringsArray, ...unknown[]]>()
      .mockResolvedValue(enrollments);
    const tx = { $queryRaw: queryRaw };
    const prisma = {
      $transaction: jest.fn(
        (work: (transaction: typeof tx) => Promise<unknown>) => work(tx),
      ),
    };
    const repository = new AttemptRepository(
      prisma as unknown as ConstructorParameters<typeof AttemptRepository>[0],
    );

    return { repository, queryRaw, transaction: prisma.$transaction };
  }

  it('locks the active enrollment at Read Committed before opening a session', async () => {
    const { repository, queryRaw, transaction } = setup([{ id: 'enrollment' }]);
    const work = jest.fn().mockResolvedValue('attempt');

    await expect(
      repository.withCreateOrResumeSession(scope, work),
    ).resolves.toBe('attempt');

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
    });

    const [template, ...parameters] = queryRaw.mock.calls[0];
    const sql = template.join('?');
    expect(sql).toContain('FROM enrollments');
    expect(sql).toContain('AND userId = ?');
    expect(sql).toContain('FOR UPDATE');
    expect(parameters).toEqual([
      scope.courseId,
      scope.learnerId,
      EnrollmentStatus.ACTIVE,
    ]);
    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      work.mock.invocationCallOrder[0],
    );
  });

  it('skips the session when no eligible enrollment is found', async () => {
    const { repository } = setup([]);
    const work = jest.fn();

    await expect(
      repository.withCreateOrResumeSession(scope, work),
    ).resolves.toBeNull();
    expect(work).not.toHaveBeenCalled();
  });
});
