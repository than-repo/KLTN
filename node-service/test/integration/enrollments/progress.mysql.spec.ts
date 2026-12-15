jest.mock('generated/prisma/client', () => {
  const { empty, sqltag } = jest.requireActual<
    typeof import('@prisma/client/runtime/client')
  >('@prisma/client/runtime/client');
  return { Prisma: { empty, sql: sqltag } };
});

jest.mock('../../../src/core/database/prisma.service', () => ({
  PrismaService: class {},
}));

import { randomUUID } from 'node:crypto';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import type { PrismaClient } from 'generated/prisma/client';
import type { PrismaService } from '../../../src/core/database/prisma.service';
import { EnrollmentRepository } from '../../../src/features/enrollments/repositories/enrollment.repository';
import { LearningProgressRepository } from '../../../src/features/learning/repositories/learning-progress.repository';
import { summarizeLessonProgress } from '../../../src/features/learning/utils/lesson-completion';

const testUrl = process.env.ENROLLMENT_PROGRESS_TEST_DATABASE_URL;
const mysqlTests = testUrl ? describe : describe.skip;

mysqlTests('Live enrollment progress on MySQL', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const url = new URL(testUrl!);
    if (
      !['localhost', '127.0.0.1'].includes(url.hostname) ||
      !/_(shadow|test)$/.test(url.pathname)
    ) {
      throw new Error('Use a local disposable *_shadow or *_test database.');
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
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('uses the same source as the workspace and filters and sorts before paging', async () => {
    const rollback = new Error('Roll back enrollment progress test data');
    await expect(
      prisma.$transaction(
        async (tx) => {
          const now = new Date();
          const learner = await tx.user.create({
            data: {
              fullName: 'Learner',
              email: `${randomUUID()}@example.invalid`,
            },
          });
          const createCourse = (title: string) =>
            tx.course.create({
              data: {
                title,
                slug: randomUUID(),
                shortDescription: 'Test course',
                level: 'BEGINNER',
                status: 'PUBLISHED',
              },
            });
          const course = await createCourse('Partially completed course');
          const empty = await createCourse('New course');
          const certified = await createCourse('Certified course');
          const [enrollment, emptyEnrollment, certifiedEnrollment] =
            await Promise.all([
              tx.enrollment.create({
                data: {
                  userId: learner.id,
                  courseId: course.id,
                  enrolledAt: new Date(0),
                },
              }),
              tx.enrollment.create({
                data: {
                  userId: learner.id,
                  courseId: empty.id,
                  enrolledAt: now,
                },
              }),
              tx.enrollment.create({
                data: {
                  userId: learner.id,
                  courseId: certified.id,
                  status: 'COMPLETED',
                  progressPercentage: 80,
                  certificate: {
                    create: {
                      learnerName: learner.fullName,
                      courseTitle: certified.title,
                      averageScore: 8,
                      level: 'GOOD',
                    },
                  },
                },
              }),
            ]);
          const section = await tx.courseSection.create({
            data: { courseId: course.id, sectionIndex: 1, title: 'Section' },
          });
          const skill = await tx.skill.create({
            data: { courseId: course.id, canonicalName: 'Mastered skill' },
          });
          const pendingSkill = await tx.skill.create({
            data: { courseId: course.id, canonicalName: 'Pending skill' },
          });
          const lessons = await Promise.all(
            Array.from({ length: 10 }, (_, index) =>
              tx.lesson.create({
                data: {
                  sectionId: section.id,
                  lessonIndex: index + 1,
                  title: `Lesson ${index + 1}`,
                  isActive: index < 9,
                  ...(index === 1
                    ? {
                        skills: {
                          connect: [{ id: skill.id }, { id: pendingSkill.id }],
                        },
                      }
                    : {}),
                },
              }),
            ),
          );
          await tx.learnerLessonCompletion.createMany({
            data: [lessons[0], lessons[1], lessons[9]].map(({ id }) => ({
              learnerId: learner.id,
              lessonId: id,
              firstCompletedAt: now,
              lastCompletedAt: now,
            })),
          });
          await tx.learnerSkillAdaptiveList.create({
            data: {
              learnerId: learner.id,
              courseId: course.id,
              skillId: skill.id,
              lastOkayAt: now,
            },
          });
          const repo = new EnrollmentRepository(tx as PrismaService);
          const workspace = async () =>
            summarizeLessonProgress(
              await LearningProgressRepository.readCourseLessons(
                tx,
                course.id,
                learner.id,
                enrollment.id,
              ),
            );
          const scope = { userId: learner.id };
          expect((await workspace()).completedLessonIds).toEqual([
            lessons[0].id,
          ]);
          const progress = await repo.findManyByUser({
            ...scope,
            progress: 'in-progress',
            limit: 1,
            offset: 0,
          });
          expect(progress[0].id).toBe(enrollment.id);
          expect(progress[0].progressPercentage).toBeCloseTo(100 / 9, 8);
          await expect(
            repo.countByUser({ ...scope, progress: 'in-progress' }),
          ).resolves.toBe(1);
          await expect(
            repo.countByUser({ ...scope, progress: 'not-started' }),
          ).resolves.toBe(1);
          await expect(
            repo.countByUser({ ...scope, progress: 'completed' }),
          ).resolves.toBe(1);
          const newest = await repo.findManyByUser({
            ...scope,
            limit: 1,
            offset: 0,
          });
          expect(newest[0]).toMatchObject({
            id: emptyEnrollment.id,
            progressPercentage: 0,
          });
          const sorted = await repo.findManyByUser({
            ...scope,
            sortField: 'progressPercentage',
            limit: 2,
            offset: 0,
          });
          expect(sorted.map(({ id }) => id)).toEqual([
            certifiedEnrollment.id,
            enrollment.id,
          ]);
          expect(sorted[0].progressPercentage).toBe(80);

          await tx.learnerSkillAdaptiveList.create({
            data: {
              learnerId: learner.id,
              courseId: course.id,
              skillId: pendingSkill.id,
              lastOkayAt: now,
            },
          });
          await tx.lessonProgress.create({
            data: {
              enrollmentId: enrollment.id,
              lessonId: lessons[2].id,
              completedAt: now,
            },
          });
          expect((await workspace()).completedLessonIds).toEqual(
            lessons.slice(0, 3).map(({ id }) => id),
          );
          const refreshed = await repo.findManyByUser({
            ...scope,
            progress: 'in-progress',
            limit: 1,
            offset: 0,
          });
          expect(refreshed[0].progressPercentage).toBeCloseTo(100 / 3, 8);
          throw rollback;
        },
        { timeout: 15_000 },
      ),
    ).rejects.toBe(rollback);
  }, 20_000);
});
