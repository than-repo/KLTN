jest.mock(
  'generated/prisma/client',
  () => {
    const { empty, sqltag } = jest.requireActual<
      typeof import('@prisma/client/runtime/client')
    >('@prisma/client/runtime/client');

    return { Prisma: { empty, sql: sqltag } };
  },
  { virtual: true },
);

jest.mock(
  'generated/prisma/enums',
  () =>
    jest.requireActual<typeof import('../../../../../generated/prisma/enums')>(
      '../../../../../generated/prisma/enums',
    ),
  { virtual: true },
);

jest.mock('../../../../../src/core/database/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import type { Sql } from '@prisma/client/runtime/client';
import { CourseLevel, EnrollmentStatus } from 'generated/prisma/enums';
import { EnrollmentRepository } from '../../../../../src/features/enrollments/repositories/enrollment.repository';

type PrismaServiceMock = {
  $queryRaw: jest.MockedFunction<(query: Sql) => Promise<unknown[]>>;
  enrollment: { findMany: jest.Mock };
};

const userId = '11111111-1111-4111-8111-111111111111';

describe(EnrollmentRepository.name, () => {
  let repository: EnrollmentRepository;
  let prisma: PrismaServiceMock;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn(),
      enrollment: { findMany: jest.fn() },
    };
    repository = new EnrollmentRepository(
      prisma as unknown as ConstructorParameters<
        typeof EnrollmentRepository
      >[0],
    );
  });

  it('applies live progress filters before pagination and binds search input', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await repository.findManyByUser({
      userId,
      limit: 9,
      offset: 18,
      level: CourseLevel.BEGINNER,
      progress: 'in-progress',
      search: 'nestjs',
      sortField: 'title',
      sortDirection: 'asc',
      status: EnrollmentStatus.ACTIVE,
    });

    const [[query]] = prisma.$queryRaw.mock.calls;
    expect(query.values).toEqual([
      userId,
      'ACTIVE',
      'BEGINNER',
      '%nestjs%',
      '%nestjs%',
      9,
      18,
    ]);
    expect(query.sql.replace(/\s+/g, ' ').trim()).toMatch(
      /WHERE progressPercentage > 0 AND progressPercentage < 100 AND hasCertificate = FALSE ORDER BY title ASC, enrollmentId ASC LIMIT \? OFFSET \?$/,
    );
    expect(prisma.enrollment.findMany).not.toHaveBeenCalled();
  });

  it('counts completed enrollments with the same live calculation and includes certificates', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ total: 3n }]);

    await expect(
      repository.countByUser({
        userId,
        progress: 'completed',
        search: 'api',
        status: EnrollmentStatus.COMPLETED,
      }),
    ).resolves.toBe(3);

    const [[query]] = prisma.$queryRaw.mock.calls;
    expect(query.values).toEqual([userId, 'COMPLETED', '%api%', '%api%']);
    expect(query.sql).toContain(
      'WHERE progressPercentage >= 100 OR hasCertificate = TRUE',
    );
    expect(query.sql).not.toContain('LIMIT');
  });

  it('paginates before computing progress when sorting by enrollment date', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await repository.findManyByUser({ userId, limit: 9, offset: 0 });

    const [[query]] = prisma.$queryRaw.mock.calls;
    const normalized = query.sql.replace(/\s+/g, ' ').trim();
    expect(normalized).toContain(
      'ORDER BY enrolledAt DESC, enrollmentId ASC LIMIT ? OFFSET ?), lesson_completion AS',
    );
    expect(query.values).toEqual([userId, 9, 0]);
  });

  it('hydrates only the selected page and keeps its computed order and progress', async () => {
    const course = { id: 'course', price: null };
    prisma.$queryRaw.mockResolvedValueOnce([
      { enrollmentId: 'second', progressPercentage: 11.111111 },
      { enrollmentId: 'first', progressPercentage: 0 },
    ]);
    prisma.enrollment.findMany.mockResolvedValueOnce([
      { id: 'first', progressPercentage: 99, course },
      { id: 'second', progressPercentage: 0, course },
    ]);

    await expect(
      repository.findManyByUser({
        userId,
        limit: 2,
        offset: 0,
        sortField: 'progressPercentage',
      }),
    ).resolves.toMatchObject([
      { id: 'second', progressPercentage: 11.111111 },
      { id: 'first', progressPercentage: 0 },
    ]);

    const [[query]] = prisma.$queryRaw.mock.calls;
    expect(query.sql.replace(/\s+/g, ' ').trim()).toMatch(
      /ORDER BY progressPercentage DESC, enrollmentId ASC LIMIT \? OFFSET \?$/,
    );
    expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId,
          isActive: true,
          deletedAt: null,
          id: { in: ['second', 'first'] },
        },
      }),
    );
  });
});
