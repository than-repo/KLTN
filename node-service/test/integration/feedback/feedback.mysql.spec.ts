jest.mock('generated/prisma/client', () => {
  const { join, sqltag, PrismaClientKnownRequestError } = jest.requireActual<
    typeof import('@prisma/client/runtime/client')
  >('@prisma/client/runtime/client');
  return {
    Prisma: {
      join,
      sql: sqltag,
      PrismaClientKnownRequestError,
      TransactionIsolationLevel: { RepeatableRead: 'RepeatableRead' },
    },
  };
});
jest.mock('src/core/database/prisma.service', () => ({
  PrismaService: class {},
}));

import { randomUUID } from 'node:crypto';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import type { PrismaClient } from 'generated/prisma/client';
import { FeedbackRepository } from 'src/features/feedback/repositories/feedback.repository';

const testUrl = process.env.FEEDBACK_TEST_DATABASE_URL;
const mysqlTests = testUrl ? describe : describe.skip;

mysqlTests('Course feedback on MySQL', () => {
  let prisma: PrismaClient;
  let repository: FeedbackRepository;
  const courseId = randomUUID();
  const emptyCourseId = randomUUID();
  const draftCourseId = randomUUID();
  const learnerIds: string[] = [];
  const courseIds = [courseId, emptyCourseId, draftCourseId];
  const page = { offset: 0, limit: 1 };

  beforeAll(async () => {
    const url = new URL(testUrl!);
    if (
      !['localhost', '127.0.0.1'].includes(url.hostname) ||
      !/_(shadow|test)$/.test(url.pathname)
    ) {
      throw new Error(
        'Feedback tests require a local disposable MySQL database.',
      );
    }
    const { PrismaClient: DatabaseClient } = jest.requireActual<
      typeof import('../../../generated/prisma/client')
    >('../../../dist/generated/prisma/client.js');
    prisma = new DatabaseClient({
      adapter: new PrismaMariaDb({
        host: url.hostname,
        port: Number(url.port || 3306),
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database: url.pathname.slice(1),
      }),
    });
    repository = new FeedbackRepository(
      prisma as unknown as ConstructorParameters<typeof FeedbackRepository>[0],
    );
    await prisma.course.createMany({
      data: courseIds.map((id) => ({
        id,
        slug: id,
        title: 'Feedback test course',
        shortDescription: 'Test course',
        level: 'BEGINNER',
        status: id === draftCourseId ? 'DRAFT' : 'PUBLISHED',
      })),
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      await prisma.courseCertificate.deleteMany({
        where: { enrollment: { courseId: { in: courseIds } } },
      });
      await prisma.enrollment.deleteMany({
        where: { courseId: { in: courseIds } },
      });
      await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
      await prisma.user.deleteMany({ where: { id: { in: learnerIds } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  async function graduate(fullName: string, certifiedCourseId = courseId) {
    const learnerId = randomUUID();
    learnerIds.push(learnerId);
    await prisma.user.create({
      data: {
        id: learnerId,
        fullName,
        email: `${learnerId}@example.invalid`,
        enrollments: {
          create: {
            courseId: certifiedCourseId,
            status: 'COMPLETED',
            certificate: {
              create: {
                learnerName: fullName,
                courseTitle: 'Feedback test course',
                averageScore: 9,
                level: 'EXCELLENT',
              },
            },
          },
        },
      },
    });
    return { courseId, learnerId };
  }

  it('limits public feedback to course graduates and keeps moderation across edits', async () => {
    const legacy = await graduate('Private learner');
    const anonymous = await graduate('Anonymous learner');
    const identified = await graduate('Named learner');
    const otherCourse = await graduate('Other course learner', emptyCourseId);
    await prisma.enrollment.create({
      data: { courseId, userId: otherCourse.learnerId },
    });
    await prisma.learnerCourseFeedback.createMany({
      data: [
        { ...legacy, rating: 3, comment: 'Previously private' },
        { ...otherCourse, rating: 1, publication: 'IDENTIFIED' },
      ],
    });
    await expect(
      repository.saveFeedback(otherCourse, { rating: 2 }),
    ).resolves.toBe(false);
    await expect(
      repository.saveFeedback(anonymous, {
        rating: 4,
        comment: 'Anonymous comment',
        publication: 'ANONYMOUS',
      }),
    ).resolves.toBe(true);
    await expect(
      repository.saveFeedback(identified, {
        rating: 5,
        publication: 'IDENTIFIED',
      }),
    ).resolves.toBe(true);
    await prisma.learnerCourseFeedback.update({
      where: { courseId_learnerId: identified },
      data: { submittedAt: new Date(Date.now() + 60_000) },
    });

    await expect(
      repository.findPublicFeedback(courseId, page),
    ).resolves.toMatchObject({
      averageRating: 4,
      ratingCount: 3,
      total: 2,
      entries: [
        {
          publication: 'IDENTIFIED',
          reviewerDisplayName: 'Named learner',
          comment: null,
        },
      ],
    });
    await expect(
      repository.findPublicFeedback(courseId, { ...page, offset: 1 }),
    ).resolves.toMatchObject({
      entries: [
        {
          publication: 'ANONYMOUS',
          reviewerDisplayName: null,
          comment: 'Anonymous comment',
        },
      ],
    });
    await expect(
      repository.findPublicFeedback(draftCourseId, page),
    ).resolves.toBeNull();
    await expect(repository.findPublicRatings(courseIds)).resolves.toEqual(
      expect.arrayContaining([
        { courseId, averageRating: 4, ratingCount: 3 },
        { courseId: emptyCourseId, averageRating: null, ratingCount: 0 },
      ]),
    );
    expect(await repository.findPublicRatings([draftCourseId])).toEqual([]);

    await expect(repository.setVisibility(identified, true)).resolves.toBe(
      true,
    );
    await expect(repository.setVisibility(identified, true)).resolves.toBe(
      true,
    );
    await repository.saveFeedback(identified, {
      rating: 2,
      publication: 'IDENTIFIED',
    });
    await expect(
      repository.findPublicFeedback(courseId, page),
    ).resolves.toMatchObject({
      averageRating: 3.5,
      ratingCount: 2,
      total: 1,
    });
    await expect(
      repository.findAdminFeedback(courseId, page),
    ).resolves.toMatchObject({
      total: 4,
      entries: [{ learnerId: identified.learnerId, isHidden: true, rating: 2 }],
    });
    await expect(repository.findPublicRatings([courseId])).resolves.toEqual([
      { courseId, averageRating: 3.5, ratingCount: 2 },
    ]);
    await expect(repository.setVisibility(identified, false)).resolves.toBe(
      true,
    );
    await expect(
      repository.findPublicFeedback(courseId, page),
    ).resolves.toMatchObject({
      ratingCount: 3,
      total: 2,
    });
    await expect(
      repository.setVisibility({ ...legacy, courseId: emptyCourseId }, true),
    ).resolves.toBe(false);
  });
});
