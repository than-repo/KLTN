import {
  ValidationPipe,
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import { dirname, resolve } from 'node:path';
import request, { type Response } from 'supertest';
import type { PrismaService } from '../../src/core/database/prisma.service';
import type { AdaptiveAttemptPathResultDto } from '../../src/features/adaptive-learning/dtos/adaptive-attempt-path.dto';
import type { AdaptiveLearningPathDto } from '../../src/features/adaptive-learning/dtos/adaptive-learning-path.dto';
import type { AttemptResultDto } from '../../src/features/assessments/dtos/attempts/attempt-result.dto';
import type { EmbeddingBatchItem } from '../../src/features/skill/interfaces/embedding.interfaces';

jest.setTimeout(180_000);

const QUESTIONS = 30;
const DAILY_ATTEMPTS = [
  { correct: 15, state: 'WEAK' },
  { correct: 21, state: 'WEAK' },
  { correct: 25, state: 'OKAY' },
  { correct: 18, state: 'REVIEW' },
  { correct: 25, state: 'OKAY' },
] as const;
const ATTEMPTS_WITH_FRESH_QUESTIONS = 3;
const BANK_SIZE = QUESTIONS * ATTEMPTS_WITH_FRESH_QUESTIONS;
const REPORT_PATH = resolve('.tmp/e2e/adaptive-learning.json');

type LearnerPathResponse = {
  success: boolean;
  data: AdaptiveLearningPathDto;
};

interface DailyResult {
  day: number;
  date: string;
  attemptId: string;
  score: number | null;
  maxScore: number | null;
  adaptivePath: LearnerPathResponse;
}

interface Fixtures {
  learnerId: string;
  reviewerId: string;
  instructorId: string;
  categoryId: string;
  courseId?: string;
}

type LoginRole = 'instructor' | 'reviewer' | 'learner';

function disposableDatabaseUrl(): string {
  const value = process.env.ADAPTIVE_E2E_DATABASE_URL;
  if (!value) {
    throw new Error(
      'Set ADAPTIVE_E2E_DATABASE_URL to a migrated local MySQL database ending in _test.',
    );
  }
  const url = new URL(value);
  if (
    url.protocol !== 'mysql:' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    !/^\/[a-zA-Z0-9_]+_test$/.test(url.pathname)
  ) {
    throw new Error(
      'Adaptive E2E requires a local MySQL database ending in _test.',
    );
  }
  return value;
}

function responseData<T>(
  response: Response,
  expected: number,
  step: string,
): T {
  const body = response.body as {
    success?: boolean;
    data?: T;
    error?: string;
    message?: unknown;
  };
  if (
    response.status !== expected ||
    body.success !== true ||
    body.data === undefined
  ) {
    throw new Error(
      `${step}: expected HTTP ${expected}, got ${response.status}. ${JSON.stringify({ error: body.error, message: body.message })}`,
    );
  }
  return body.data;
}

async function recordResults(results: DailyResult[]): Promise<void> {
  await mkdir(dirname(REPORT_PATH), { recursive: true });
  await writeFile(REPORT_PATH, `${JSON.stringify(results, null, 2)}\n`, 'utf8');
}

describe('Adaptive learning across five days (HTTP and MySQL)', () => {
  const savedEnv = process.env;
  const runId = randomUUID();
  const password = `Test!${randomUUID()}`;
  const email = (role: LoginRole) => `adaptive-${role}-${runId}@example.com`;
  const ids: Fixtures = {
    instructorId: randomUUID(),
    reviewerId: randomUUID(),
    learnerId: randomUUID(),
    categoryId: randomUUID(),
  };
  let app: INestApplication<Server> | undefined;
  let prisma: PrismaService | undefined;
  let bootApp: () => Promise<INestApplication<Server>>;

  beforeAll(async () => {
    const databaseUrl = disposableDatabaseUrl();
    process.env = {
      ...savedEnv,
      DATABASE_URL: databaseUrl,
      JWT_SECRET: randomUUID() + randomUUID(),
      JWT_ACCESS_EXPIRES_IN: '15m',
      REFRESH_TOKEN_EXPIRES_IN: '7d',
      REFRESH_TOKEN_MAX_AGE_MS: '604800000',
      THROTTLE_TTL: '60000',
      THROTTLE_LIMIT: '120',
      ADAPTIVE_MIN_GRADED_ANSWERS: '3',
      ADAPTIVE_MASTERY_THRESHOLD: '0.70',
      GOOGLE_CLIENT_ID: 'adaptive-e2e',
      GOOGLE_CLIENT_SECRET: 'adaptive-e2e',
      GOOGLE_CALLBACK_URL: 'http://127.0.0.1/auth/google/callback',
      CLOUDINARY_CLOUD_NAME: 'adaptive-e2e',
      CLOUDINARY_API_KEY: 'adaptive-e2e',
      CLOUDINARY_API_SECRET: 'adaptive-e2e',
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: '2525',
      MAIL_SECURE: 'false',
      MAIL_USER: 'adaptive-e2e',
      MAIL_PASSWORD: 'adaptive-e2e',
      MAIL_FROM_NAME: 'Adaptive E2E',
      MAIL_FROM_EMAIL: 'adaptive-e2e@example.com',
      VNPAY_TMN_CODE: 'adaptive-e2e',
      VNPAY_HASH_SECRET: 'adaptive-e2e',
      VNPAY_PAYMENT_URL: 'http://127.0.0.1/payments',
      VNPAY_RETURN_URL: 'http://127.0.0.1/payments/return',
    };

    // Only Date advances. Supertest, Prisma, cron and the polling loop use real timers.
    jest.useFakeTimers({
      now: new Date('2026-01-12T12:00:00.000Z'),
      doNotFake: [
        'performance',
        'hrtime',
        'nextTick',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
      ],
    });

    // Build first so Prisma can resolve its generated JavaScript and WASM imports.
    const { AppModule } = jest.requireActual<
      typeof import('../../src/app.module')
    >('../../dist/src/app.module.js');
    const { PrismaService: DatabaseService } = jest.requireActual<
      typeof import('../../src/core/database/prisma.service')
    >('../../dist/src/core/database/prisma.service.js');
    const { EmbeddingService } = jest.requireActual<
      typeof import('../../src/features/skill/services/embedding.service')
    >('../../dist/src/features/skill/services/embedding.service.js');
    const { HttpExceptionFilter } = jest.requireActual<
      typeof import('../../src/common/filters/http-exception.filter')
    >('../../dist/src/common/filters/http-exception.filter.js');
    const { PrismaClientExceptionFilter } = jest.requireActual<
      typeof import('../../src/common/filters/prisma-client-exception.filter')
    >('../../dist/src/common/filters/prisma-client-exception.filter.js');

    prisma = new DatabaseService(
      new ConfigService({ DATABASE_URL: databaseUrl }),
    );
    await prisma.$connect();
    const passwordHash = await bcrypt.hash(password, 4);
    await prisma.$transaction([
      prisma.user.createMany({
        data: [
          {
            id: ids.instructorId,
            email: email('instructor'),
            fullName: 'Adaptive Instructor',
            role: 'INSTRUCTOR',
            passwordHash,
          },
          {
            id: ids.reviewerId,
            email: email('reviewer'),
            fullName: 'Adaptive Reviewer',
            role: 'REVIEWER',
            passwordHash,
          },
          {
            id: ids.learnerId,
            email: email('learner'),
            fullName: 'Adaptive Learner',
            role: 'LEARNER',
            passwordHash,
          },
        ],
      }),
      prisma.category.create({
        data: {
          id: ids.categoryId,
          name: 'Adaptive E2E',
          slug: `adaptive-${runId}`,
        },
      }),
      prisma.courseReviewerCategory.create({
        data: { reviewerId: ids.reviewerId, categoryId: ids.categoryId },
      }),
    ]);

    bootApp = async () => {
      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(EmbeddingService)
        .useValue({
          generateEmbeddings: (items: EmbeddingBatchItem[]) =>
            Promise.resolve(
              items.map(({ id }) => ({
                id,
                dimensions: 3,
                embedding: [1, 0, 0],
              })),
            ),
        })
        .compile();
      const nextApp = module.createNestApplication<INestApplication<Server>>({
        logger: ['error'],
      });
      nextApp.setGlobalPrefix('api');
      nextApp.enableVersioning({ type: VersioningType.URI });
      nextApp.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
          transformOptions: { enableImplicitConversion: true },
        }),
      );
      nextApp.useGlobalFilters(
        new PrismaClientExceptionFilter(),
        new HttpExceptionFilter(),
      );
      try {
        await nextApp.listen(0, '127.0.0.1');
        return nextApp;
      } catch (error) {
        await nextApp.close();
        throw error;
      }
    };

    app = await bootApp();
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      jest.useRealTimers();
      try {
        if (prisma) {
          const { courseId, learnerId, instructorId, reviewerId, categoryId } =
            ids;
          const database = prisma;
          await database.$transaction(async (tx) => {
            if (courseId) {
              await tx.assessmentAttempt.deleteMany({
                where: { learnerId, assessment: { courseId } },
              });
              await tx.masteryQueue.deleteMany({
                where: { learnerId, courseId },
              });
              await tx.learnerSkillAdaptiveList.deleteMany({
                where: { learnerId, courseId },
              });
              await tx.learnerSkillMastery.deleteMany({
                where: { learnerId, courseId },
              });
              await tx.enrollment.deleteMany({
                where: { userId: learnerId, courseId },
              });
              await tx.skill.deleteMany({ where: { courseId } });
              await tx.course.deleteMany({ where: { id: courseId } });
            }
            await tx.category.deleteMany({ where: { id: categoryId } });
            await tx.user.deleteMany({
              where: { id: { in: [learnerId, instructorId, reviewerId] } },
            });
          });
        }
      } finally {
        try {
          await prisma?.$disconnect();
        } finally {
          process.env = savedEnv;
        }
      }
    }
  });

  function http() {
    if (!app) throw new Error('The adaptive test app is unavailable.');
    return request(app.getHttpServer());
  }

  async function restartApp(now?: Date): Promise<void> {
    await app?.close();
    app = undefined;
    if (now) jest.setSystemTime(now);
    app = await bootApp();
  }

  async function login(role: LoginRole): Promise<string> {
    const response = await http()
      .post('/api/v1/auth/login')
      .send({ email: email(role), password });
    const login = responseData<{ accessToken: string; user: { role: string } }>(
      response,
      200,
      `log in as ${role}`,
    );
    expect(login.user.role).toBe(role.toUpperCase());
    return `Bearer ${login.accessToken}`;
  }

  async function readPathAfterAttempt(
    pathUrl: string,
    token: string,
    attemptId: string,
  ): Promise<LearnerPathResponse> {
    for (let poll = 0; poll < 3; poll++) {
      const response = await http()
        .get(`${pathUrl}/attempts/${attemptId}`)
        .set('Authorization', token);
      expect(response.headers['cache-control']).toBe('no-store');
      if (response.status === 202) {
        expect(responseData(response, 202, 'pending adaptive path')).toEqual({
          attemptId,
          status: 'PENDING',
        });
        continue;
      }
      const result = responseData<AdaptiveAttemptPathResultDto>(
        response,
        200,
        'get adaptive path after quiz',
      );
      if (result.status !== 'COMPLETED' || !result.path) {
        throw new Error(
          `Expected a completed mastery job, got ${result.status}.`,
        );
      }
      expect(result.attemptId).toBe(attemptId);
      return { success: true, data: result.path };
    }
    throw new Error(`Adaptive path is still pending for attempt ${attemptId}.`);
  }

  it('publishes a reviewed course and records each day of the learner’s adaptive path', async () => {
    const results: DailyResult[] = [];
    await recordResults(results);
    const instructor = await login('instructor');
    const courses = '/api/v1/instructor/courses';
    const course = responseData<{ id: string; status: string }>(
      await http()
        .post(courses)
        .set('Authorization', instructor)
        .send({
          title: `Adaptive E2E ${runId}`,
          shortDescription: 'Practice the same skill over five days.',
          level: 'BEGINNER',
          price: 0,
          categoryIds: [ids.categoryId],
        }),
      201,
      'create course',
    );
    ids.courseId = course.id;
    expect(course.status).toBe('DRAFT');
    const courseUrl = `${courses}/${course.id}`;
    const section = responseData<{ id: string }>(
      await http()
        .post(`${courseUrl}/sections`)
        .set('Authorization', instructor)
        .send({ title: 'Practice section' }),
      201,
      'create section',
    );
    const createSkill = async (canonicalName: string, parentId?: string) =>
      responseData<{ id: string }>(
        await http()
          .post('/api/v1/skill')
          .set('Authorization', instructor)
          .send({
            courseId: course.id,
            canonicalName,
            difficulty: 'EASY',
            parentId,
          }),
        201,
        `create ${canonicalName}`,
      );
    const createLesson = async (title: string, skillIds: string[]) =>
      responseData<{ id: string; skills: { id: string }[] }>(
        await http()
          .post(`${courseUrl}/sections/${section.id}/lessons`)
          .set('Authorization', instructor)
          .send({ title, skillIds }),
        201,
        `create ${title}`,
      );
    const parent = await createSkill('Parent skill');
    const skill = await createSkill('Practice skill', parent.id);
    const child = await createSkill('Child skill', skill.id);
    const lesson = await createLesson('Practice lesson', [skill.id]);
    const alternate = await createLesson('Alternate practice', [skill.id]);
    const nextLesson = await createLesson('Related topic', [
      parent.id,
      child.id,
    ]);
    expect(lesson.skills.map(({ id }) => id)).toEqual([skill.id]);

    const submittedCourse = responseData<{ status: string }>(
      await http()
        .patch(`${courseUrl}/submit-for-review`)
        .set('Authorization', instructor),
      200,
      'submit course for review',
    );
    expect(submittedCourse.status).toBe('IN_REVIEW');
    const reviewer = await login('reviewer');
    const claim = responseData<{ reviewId: string; reviewStatus: string }>(
      await http()
        .post(`/api/v1/reviewer/courses/${course.id}/claim`)
        .set('Authorization', reviewer),
      201,
      'claim review',
    );
    expect(claim.reviewStatus).toBe('PENDING');
    const approval = responseData<{
      reviewStatus: string;
      course: { status: string };
    }>(
      await http()
        .patch(`/api/v1/reviewer/courses/${claim.reviewId}/decision`)
        .set('Authorization', reviewer)
        .send({ status: 'APPROVED' }),
      200,
      'approve course',
    );
    expect(approval).toMatchObject({
      reviewStatus: 'APPROVED',
      course: { status: 'PUBLISHED' },
    });

    const instructorAssessments = `/api/v1/instructor/course/${course.id}/assessments`;
    async function createPublishedQuiz(
      title: string,
      author: string,
      skillId: string,
      questionCount: number,
      maxAttempts: number,
    ): Promise<{ id: string }> {
      const assessment = responseData<{ id: string }>(
        await http()
          .post(`${instructorAssessments}/draft`)
          .set('Authorization', author)
          .send({
            title,
            type: 'QUIZ',
            passingScore: 70,
            maxAttempts,
            timeLimitMinutes: 20,
            afterLesson: lesson.id,
          }),
        201,
        'create quiz',
      );
      const instructorAssessment = `${instructorAssessments}/${assessment.id}`;
      const bankSize = questionCount * ATTEMPTS_WITH_FRESH_QUESTIONS;
      for (let position = 1; position <= bankSize; position++) {
        // Keep large authoring batches below the API limit.
        if (position > 1 && (position - 1) % QUESTIONS === 0)
          await restartApp();
        const question = responseData<{ id: string }>(
          await http()
            .post(`${instructorAssessment}/questions`)
            .set('Authorization', author)
            .send({
              questionText: `Practice question ${position}`,
              type: 'TRUE_FALSE',
              points: 1,
              skillIds: [skillId],
            }),
          201,
          `create question ${position}`,
        );
        responseData(
          await http()
            .patch(`${instructorAssessment}/questions/${question.id}/answer`)
            .set('Authorization', author)
            .send({ correctOptionAnswer: 'true' }),
          200,
          `set answer ${position}`,
        );
      }
      responseData(
        await http()
          .patch(
            `/api/v1/instuctor/course/${course.id}/assessment/${assessment.id}/blueprint`,
          )
          .set('Authorization', author)
          .send({
            easyQuestionCount: questionCount,
            mediumQuestionCount: 0,
            hardQuestionCount: 0,
          }),
        200,
        'configure quiz blueprint',
      );
      const published = responseData<{ status: string }>(
        await http()
          .patch(`${instructorAssessment}/publish`)
          .set('Authorization', author),
        200,
        'publish quiz',
      );
      expect(published.status).toBe('PUBLISHED');
      return assessment;
    }

    const assessment = await createPublishedQuiz(
      'Five-day practice quiz',
      instructor,
      skill.id,
      QUESTIONS,
      DAILY_ATTEMPTS.length,
    );

    let learner = await login('learner');
    responseData(
      await http()
        .post(`/api/v1/enrollments/courses/${course.id}`)
        .set('Authorization', learner),
      201,
      'enroll learner',
    );
    const learnerCourse = `/api/v1/learner/course/${course.id}`;
    const attempts = `${learnerCourse}/assessments/${assessment.id}/attempts`;
    const pathUrl = `${learnerCourse}/adaptive-learning`;
    const initialPath = responseData<AdaptiveLearningPathDto>(
      await http().get(pathUrl).set('Authorization', learner),
      200,
      'initial adaptive path',
    );
    expect(initialPath.mode).toBe('INITIAL');
    expect(initialPath.masteryMap.map(({ status }) => status)).toEqual([
      'UNASSESSED',
      'UNASSESSED',
      'UNASSESSED',
    ]);
    expect(initialPath.nextLessons).toEqual(
      [lesson.id, alternate.id, nextLesson.id].map((lessonId): unknown =>
        expect.objectContaining({ lessonId, relatedLessons: [] }),
      ),
    );

    const relatedSkillLinks: unknown = expect.arrayContaining([
      {
        nextSkillId: child.id,
        relatedSkillId: skill.id,
        relationship: 'PARENT',
      },
      {
        nextSkillId: parent.id,
        relatedSkillId: skill.id,
        relationship: 'CHILD',
      },
    ]);
    const relatedLesson = (lessonId: string): unknown =>
      expect.objectContaining({
        lessonId,
        skillLinks: relatedSkillLinks,
      });
    const recordCompletion = async (lessonId: string) =>
      responseData<{ lastCompletedAt: string }>(
        await http()
          .post(
            `/api/v2/learning/courses/${course.id}/lessons/${lessonId}/completion`,
          )
          .set('Authorization', learner),
        200,
        'record lesson completion',
      );

    const assignedQuestionIds = new Set<string>();
    for (const [index, expected] of DAILY_ATTEMPTS.entries()) {
      const day = index + 1;
      const dayStart = new Date(Date.UTC(2026, 0, 12 + index, 12));
      if (index > 0) {
        // Restart the test app so request counters roll over with the simulated day.
        await restartApp(dayStart);
        learner = await login('learner');
      }
      const started = responseData<{
        attemptId: string;
        action: string;
        attemptNumber: number;
      }>(
        await http().post(attempts).set('Authorization', learner),
        201,
        `day ${day}: start attempt`,
      );
      expect(started).toMatchObject({ action: 'CREATED', attemptNumber: day });
      const attemptUrl = `${attempts}/${started.attemptId}`;
      const active = responseData<{
        questions: { questionId: string; order: number }[];
      }>(
        await http().get(attemptUrl).set('Authorization', learner),
        200,
        `day ${day}: get questions`,
      );
      expect(active.questions).toHaveLength(QUESTIONS);
      const assigned = [...active.questions].sort(
        (left, right) => left.order - right.order,
      );
      expect(new Set(assigned.map(({ questionId }) => questionId)).size).toBe(
        QUESTIONS,
      );
      for (const [position, question] of assigned.entries()) {
        expect(assignedQuestionIds.has(question.questionId)).toBe(
          day > ATTEMPTS_WITH_FRESH_QUESTIONS,
        );
        assignedQuestionIds.add(question.questionId);
        const answer =
          position < QUESTIONS - expected.correct ? 'false' : 'true';
        responseData(
          await http()
            .patch(`${attemptUrl}/answers/${question.questionId}`)
            .set('Authorization', learner)
            .send({ answer, expectedSavedAt: null }),
          200,
          `day ${day}: save answer ${position + 1}`,
        );
      }

      const result = responseData<AttemptResultDto>(
        await http().post(`${attemptUrl}/submit`).set('Authorization', learner),
        200,
        `day ${day}: submit attempt`,
      );
      expect(result).toMatchObject({
        score: expected.correct,
        maxScore: QUESTIONS,
        submittedAt: dayStart.toISOString(),
      });
      const body = await readPathAfterAttempt(
        pathUrl,
        learner,
        started.attemptId,
      );
      results.push({
        day,
        date: dayStart.toISOString().slice(0, 10),
        attemptId: started.attemptId,
        score: result.score,
        maxScore: result.maxScore,
        adaptivePath: body,
      });
      await recordResults(results);

      const path = body.data;
      const skillState = {
        skillId: skill.id,
        status: expected.state,
        evaluatedAnswerCount: QUESTIONS,
        evaluatedAt: dayStart.toISOString(),
      };
      expect(path.mode).toBe('ADAPTIVE');
      expect(
        path.masteryMap.find(({ skillId }) => skillId === skill.id),
      ).toEqual(expect.objectContaining(skillState));
      expect(path.nextLessons).toEqual(
        expected.state === 'WEAK'
          ? []
          : [
              expect.objectContaining({
                lessonId: nextLesson.id,
                relatedLessons: [
                  relatedLesson(lesson.id),
                  relatedLesson(alternate.id),
                ],
              }),
            ],
      );
      expect(path.weakness).toEqual(
        expected.state === 'WEAK' ? [expect.objectContaining(skillState)] : [],
      );
      expect(path.review).toEqual(
        expected.state === 'REVIEW'
          ? [
              expect.objectContaining({
                skillId: skill.id,
                lastOkayAt: '2026-01-14T12:00:00.000Z',
              }),
            ]
          : [],
      );
      expect(path.recommendations).toEqual(
        expected.state === 'OKAY'
          ? []
          : [
              expect.objectContaining({
                lessonId: lesson.id,
                primarySkillId: skill.id,
                reasons: [
                  expect.objectContaining({
                    skillId: skill.id,
                    action:
                      expected.state === 'WEAK'
                        ? 'BUILD_SKILL'
                        : 'REFRESH_SKILL',
                  }),
                ],
              }),
            ],
      );
      if (expected.state === 'REVIEW') {
        expect(path.review[0].lastOkayMastery).toBe(
          results[2].adaptivePath.data.masteryMap.find(
            ({ skillId }) => skillId === skill.id,
          )?.evaluatedMastery,
        );
      }

      if (day === 1 || expected.state === 'REVIEW') {
        jest.setSystemTime(dayStart.getTime() + 1000);
        await recordCompletion(lesson.id);
        const afterCompletion = responseData<AdaptiveLearningPathDto>(
          await http().get(pathUrl).set('Authorization', learner),
          200,
          'adaptive path after completion',
        );
        expect(afterCompletion.recommendations[0]?.lessonId).toBe(
          day === 1 ? lesson.id : alternate.id,
        );
        expect(afterCompletion.nextLessons).toEqual(path.nextLessons);
        expect(afterCompletion.review).toEqual(path.review);
      }
    }

    const currentInstructor = await login('instructor');
    expect(
      responseData<boolean>(
        await http()
          .delete(
            `/api/v1/skill/${skill.id}/course/${course.id}/section/${section.id}/lesson/${alternate.id}/skill-detachment`,
          )
          .set('Authorization', currentInstructor),
        200,
        'detach refresher skill',
      ),
    ).toBe(true);
    const afterDetach = responseData<AdaptiveLearningPathDto>(
      await http().get(pathUrl).set('Authorization', learner),
      200,
      'adaptive path after detachment',
    );
    expect(afterDetach.nextLessons).toEqual([
      expect.objectContaining({
        lessonId: nextLesson.id,
        relatedLessons: [relatedLesson(lesson.id)],
      }),
    ]);

    expect(assignedQuestionIds.size).toBe(BANK_SIZE);
    const jobs = await prisma?.masteryJob.findMany({
      where: { learnerId: ids.learnerId, courseId: course.id },
      orderBy: { sequence: 'asc' },
      select: { attemptId: true, status: true, sequence: true },
    });
    expect(jobs).toEqual(
      results.map(({ day, attemptId }) => ({
        attemptId,
        status: 'COMPLETED',
        sequence: day,
      })),
    );

    const warmup = await createPublishedQuiz(
      'Single-answer quiz',
      currentInstructor,
      child.id,
      1,
      1,
    );
    const warmupAttempts = `${learnerCourse}/assessments/${warmup.id}/attempts`;
    const startedWarmup = responseData<{ attemptId: string }>(
      await http().post(warmupAttempts).set('Authorization', learner),
      201,
      'start single-answer quiz',
    );
    const warmupAttempt = `${warmupAttempts}/${startedWarmup.attemptId}`;
    await http()
      .get(`${pathUrl}/attempts/${startedWarmup.attemptId}`)
      .set('Authorization', learner)
      .expect(409);
    const activeWarmup = responseData<{ questions: { questionId: string }[] }>(
      await http().get(warmupAttempt).set('Authorization', learner),
      200,
      'read single-answer quiz',
    );
    responseData(
      await http()
        .patch(
          `${warmupAttempt}/answers/${activeWarmup.questions[0].questionId}`,
        )
        .set('Authorization', learner)
        .send({ answer: 'true', expectedSavedAt: null }),
      200,
      'save single-answer quiz',
    );
    responseData(
      await http()
        .post(`${warmupAttempt}/submit`)
        .set('Authorization', learner),
      200,
      'submit single-answer quiz',
    );
    const afterWarmup = await readPathAfterAttempt(
      pathUrl,
      learner,
      startedWarmup.attemptId,
    );
    expect(afterWarmup.data.masteryMap).toContainEqual(
      expect.objectContaining({
        skillId: child.id,
        status: 'UNASSESSED',
        pendingAnswerCount: 1,
        evaluatedAt: null,
      }),
    );
    expect(afterWarmup.data.nextLessons).toEqual(afterDetach.nextLessons);

    console.log(`Adaptive learning responses saved to ${REPORT_PATH}`);
  });
});
