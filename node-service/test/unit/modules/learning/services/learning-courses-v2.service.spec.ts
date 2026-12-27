jest.mock(
  'generated/prisma/enums',
  () => ({
    CourseLevel: {
      BEGINNER: 'BEGINNER',
    },
    EnrollmentStatus: {
      ACTIVE: 'ACTIVE',
    },
    MediaTypeEnum: {
      AUDIO: 'AUDIO',
      DOCUMENT: 'DOCUMENT',
      IMAGE: 'IMAGE',
      OTHER: 'OTHER',
      VIDEO: 'VIDEO',
    },
    PaymentMethod: {
      SIMULATION: 'SIMULATION',
      VNPAY: 'VNPAY',
    },
    PaymentStatus: {
      PAID: 'PAID',
    },
  }),
  { virtual: true },
);

import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentsService } from '../../../../../src/features/enrollments/services/enrollments.service';
import type { ILearningCourseV2Repository } from '../../../../../src/features/learning/interfaces/learning-course-v2.repository.interface';
import { LEARNING_COURSE_V2_REPOSITORY } from '../../../../../src/features/learning/repositories/learning-course-v2.repository.token';
import { LearningCoursesV2Service } from '../../../../../src/features/learning/services/learning-courses-v2.service';

type LearningCourseV2RepositoryMock = jest.Mocked<ILearningCourseV2Repository>;

const learnerId = '11111111-1111-4111-8111-111111111111';
const courseId = '22222222-2222-4222-8222-222222222222';
const sectionId = '33333333-3333-4333-8333-333333333333';
const lessonId = '44444444-4444-4444-8444-444444444444';

describe('LearningCoursesV2Service', () => {
  let service: LearningCoursesV2Service;
  let learningCourseRepository: LearningCourseV2RepositoryMock;
  let enrollmentsService: jest.Mocked<
    Pick<EnrollmentsService, 'findByCourseIdAndUserId'>
  >;

  beforeEach(async () => {
    learningCourseRepository = {
      findPublishedCourseIdBySlug: jest.fn().mockResolvedValue(courseId),
      findFirstLessonIds: jest.fn(),
      findFirstLessonDetails: jest.fn().mockResolvedValue([]),
      existsCourseForLearning: jest.fn(),
      existsSectionForLearning: jest.fn(),
      findCourseOverview: jest.fn(),
      findSyllabus: jest.fn(),
      findSections: jest.fn(),
      findLessons: jest.fn(),
      findLessonDetail: jest.fn(),
      recordLessonCompletion: jest.fn(),
    };
    enrollmentsService = {
      findByCourseIdAndUserId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LearningCoursesV2Service,
        {
          provide: LEARNING_COURSE_V2_REPOSITORY,
          useValue: learningCourseRepository,
        },
        {
          provide: EnrollmentsService,
          useValue: enrollmentsService,
        },
      ],
    }).compile();

    service = module.get(LearningCoursesV2Service);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns only section and lesson metadata in the enrolled learner syllabus', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(
      makeEnrollment(),
    );
    const lesson = {
      id: lessonId,
      title: 'Introduction',
      files: [{ url: 'private' }],
    };
    learningCourseRepository.findSyllabus.mockResolvedValue([
      { id: sectionId, title: 'Basics', lessons: [lesson] },
    ]);

    await expect(service.getSyllabus(learnerId, courseId)).resolves.toEqual({
      sections: [
        {
          id: sectionId,
          title: 'Basics',
          lessons: [{ id: lessonId, title: 'Introduction' }],
        },
      ],
    });
    expect(learningCourseRepository.findSyllabus.mock.calls).toEqual([
      [courseId],
    ]);
  });

  it('rejects syllabus requests before reading lessons when the learner is not enrolled', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(null);

    await expect(
      service.getSyllabus(learnerId, courseId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(learningCourseRepository.findSyllabus.mock.calls).toHaveLength(0);
  });

  it('resolves the public slug and only returns section summary fields', async () => {
    learningCourseRepository.findSections.mockResolvedValue({
      data: [
        {
          id: sectionId,
          title: 'Basics',
          sectionIndex: 0,
          lessonCount: 2,
          description: 'Private',
        },
      ],
      total: 1,
    });
    const result = await service.getPublicCurriculumSections('basics', {});
    expect(
      learningCourseRepository.findPublishedCourseIdBySlug.mock.calls,
    ).toEqual([['basics']]);
    expect(learningCourseRepository.findSections.mock.calls).toContainEqual([
      courseId,
      { page: 1, limit: 20, offset: 0 },
    ]);
    expect(result.data).toEqual([
      { id: sectionId, title: 'Basics', sectionIndex: 0, lessonCount: 2 },
    ]);
    expect(enrollmentsService.findByCourseIdAndUserId).not.toHaveBeenCalled();
  });

  it('rejects unavailable courses and sections outside the published course', async () => {
    learningCourseRepository.findPublishedCourseIdBySlug.mockResolvedValueOnce(
      null,
    );
    await expect(
      service.getPublicCurriculumSections('draft', {}),
    ).rejects.toThrow(NotFoundException);
    expect(learningCourseRepository.findSections.mock.calls).toHaveLength(0);
    learningCourseRepository.existsSectionForLearning.mockResolvedValue(false);
    await expect(
      service.getPublicCurriculumLessons('basics', sectionId, {}),
    ).rejects.toThrow(NotFoundException);
    expect(
      learningCourseRepository.existsSectionForLearning.mock.calls,
    ).toEqual([[courseId, sectionId]]);
    expect(
      learningCourseRepository.findFirstLessonDetails.mock.calls,
    ).toHaveLength(0);
  });

  it('only expands the matching course preview when the second lesson starts a new section', async () => {
    const summary = {
      id: lessonId,
      title: 'Second',
      lessonIndex: 0,
      description: 'Intro',
      fileCount: 2,
    };
    const locked = { id: 'third', title: 'Third', lessonIndex: 1 };
    learningCourseRepository.existsSectionForLearning.mockResolvedValue(true);
    learningCourseRepository.findLessons.mockResolvedValue({
      data: [summary, { ...locked, description: 'Private', fileCount: 1 }],
      total: 3,
    });
    learningCourseRepository.findFirstLessonDetails.mockResolvedValue([
      {
        id: 'first',
        title: 'First',
        lessonIndex: 0,
        description: null,
        files: [],
        skills: [],
      },
      {
        ...summary,
        files: [
          {
            id: 'video',
            type: 'VIDEO',
            isLocal: true,
            url: '/lesson-media/video/content',
          },
          {
            id: 'pdf',
            type: 'DOCUMENT',
            isLocal: false,
            url: 'https://example.com/reading.pdf',
          },
        ],
        skills: [
          {
            id: 'skill',
            canonicalName: 'Routing',
            description: null,
            aliases: null,
            difficulty: 'EASY',
          },
        ],
      },
    ]);
    const result = await service.getPublicCurriculumLessons(
      'basics',
      sectionId,
      { limit: 2 },
    );
    expect(learningCourseRepository.findFirstLessonDetails.mock.calls).toEqual([
      [courseId, 2],
    ]);
    expect(result.meta).toMatchObject({ total: 3, hasNextPage: true });
    expect(result.data).toEqual([
      {
        id: lessonId,
        title: 'Second',
        lessonIndex: 0,
        description: 'Intro',
        files: [
          { id: 'video', type: 'VIDEO', url: '/lesson-media/video/preview' },
          {
            id: 'pdf',
            type: 'DOCUMENT',
            url: 'https://example.com/reading.pdf',
          },
        ],
        skills: [
          {
            id: 'skill',
            canonicalName: 'Routing',
            description: null,
            aliases: null,
            difficulty: 'EASY',
          },
        ],
      },
      locked,
    ]);
  });

  it('keeps the second lesson on page two previewable with a page size of one', async () => {
    const lesson = {
      id: lessonId,
      title: 'Second',
      lessonIndex: 5,
      description: 'Preview',
    };
    learningCourseRepository.existsSectionForLearning.mockResolvedValue(true);
    learningCourseRepository.findLessons.mockResolvedValue({
      data: [{ ...lesson, fileCount: 0 }],
      total: 3,
    });
    learningCourseRepository.findFirstLessonDetails.mockResolvedValue([
      { ...lesson, id: 'first', lessonIndex: 2, files: [], skills: [] },
      { ...lesson, files: [], skills: [] },
    ]);
    const result = await service.getPublicCurriculumLessons(
      'basics',
      sectionId,
      { page: 2, limit: 1 },
    );
    expect(result.data).toEqual([{ ...lesson, files: [], skills: [] }]);
    expect(result.meta).toMatchObject({ page: 2, limit: 1, total: 3 });
  });

  it('does not restart the preview allowance on later pages', async () => {
    learningCourseRepository.existsSectionForLearning.mockResolvedValue(true);
    learningCourseRepository.findLessons.mockResolvedValue({
      total: 3,
      data: [
        {
          id: lessonId,
          title: 'An introduction',
          lessonIndex: 0,
          description: 'Learner-only content',
          fileCount: 2,
        },
      ],
    });

    const outline = await service.getPublicCurriculumLessons(
      'basics',
      sectionId,
      { page: 3, limit: 1 },
    );
    expect(JSON.parse(JSON.stringify(outline))).toMatchObject({
      data: [{ id: lessonId, title: 'An introduction', lessonIndex: 0 }],
      meta: { total: 3 },
    });
    expect(Object.keys(outline.data[0]).sort()).toEqual([
      'id',
      'lessonIndex',
      'title',
    ]);
    expect(
      learningCourseRepository.findFirstLessonDetails.mock.calls,
    ).toHaveLength(0);
    expect(enrollmentsService.findByCourseIdAndUserId).not.toHaveBeenCalled();
  });

  it('records completion for the enrolled learner and returns both timestamps', async () => {
    const firstCompletedAt = new Date('2026-11-01T00:00:00.000Z');
    const lastCompletedAt = new Date('2026-11-02T00:00:00.000Z');
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(
      makeEnrollment(),
    );
    learningCourseRepository.recordLessonCompletion.mockResolvedValue({
      lessonId,
      firstCompletedAt,
      lastCompletedAt,
    });

    await expect(
      service.recordLessonCompletion(learnerId, courseId, lessonId),
    ).resolves.toEqual({ lessonId, firstCompletedAt, lastCompletedAt });
    expect(
      learningCourseRepository.recordLessonCompletion.mock.calls,
    ).toContainEqual([learnerId, courseId, lessonId, expect.any(Date)]);
  });

  it('requires enrollment before writing a completion', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(null);
    await expect(
      service.recordLessonCompletion(learnerId, courseId, lessonId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      learningCourseRepository.recordLessonCompletion.mock.calls,
    ).toHaveLength(0);
  });

  it('denies learners without a current enrollment', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(null);

    await expect(
      service.getCourseOverview(learnerId, courseId),
    ).rejects.toThrow(ForbiddenException);
    expect(learningCourseRepository.findCourseOverview.mock.calls).toHaveLength(
      0,
    );
  });

  it('returns a lightweight course overview with learner progress', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(
      makeEnrollment(37),
    );
    learningCourseRepository.findCourseOverview.mockResolvedValue({
      id: courseId,
      title: 'NestJS Fundamentals',
      slug: 'nestjs-fundamentals',
      shortDescription: 'Build APIs with NestJS.',
      thumbnailUrl: null,
      contentSummary: {
        sectionCount: 4,
        lessonCount: 42,
      },
    });

    await expect(
      service.getCourseOverview(learnerId, courseId),
    ).resolves.toEqual({
      id: courseId,
      title: 'NestJS Fundamentals',
      slug: 'nestjs-fundamentals',
      shortDescription: 'Build APIs with NestJS.',
      thumbnailUrl: null,
      progressPercentage: 37,
      contentSummary: {
        sectionCount: 4,
        lessonCount: 42,
      },
    });
  });

  it('returns paginated sections and clamps large limits', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(
      makeEnrollment(),
    );
    learningCourseRepository.existsCourseForLearning.mockResolvedValue(true);
    learningCourseRepository.findSections.mockResolvedValue({
      data: [
        {
          id: sectionId,
          title: 'Getting started',
          description: null,
          sectionIndex: 0,
          lessonCount: 12,
        },
      ],
      total: 51,
    });

    const result = await service.getSections(learnerId, courseId, {
      page: 2,
      limit: 200,
    });

    expect(learningCourseRepository.findSections.mock.calls).toContainEqual([
      courseId,
      {
        page: 2,
        limit: 50,
        offset: 50,
      },
    ]);
    expect(result.meta).toEqual({
      page: 2,
      limit: 50,
      total: 51,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });
  });

  it('throws not found before listing lessons for an invalid section', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(
      makeEnrollment(),
    );
    learningCourseRepository.existsSectionForLearning.mockResolvedValue(false);

    await expect(
      service.getLessons(learnerId, courseId, sectionId, {}),
    ).rejects.toThrow(NotFoundException);
    expect(learningCourseRepository.findLessons.mock.calls).toHaveLength(0);
  });

  it('returns one lesson detail with files on demand', async () => {
    enrollmentsService.findByCourseIdAndUserId.mockResolvedValue(
      makeEnrollment(),
    );
    learningCourseRepository.findLessonDetail.mockResolvedValue({
      id: lessonId,
      title: 'Introduction',
      description: 'Course introduction.',
      lessonIndex: 0,
      skills: [],
      files: [
        {
          isLocal: false,
          id: '55555555-5555-4555-8555-555555555555',
          url: 'https://example.com/intro.mp4',
          type: 'VIDEO',
        },
      ],
    });

    await expect(
      service.getLessonDetail(learnerId, courseId, lessonId),
    ).resolves.toEqual({
      skills: [],
      id: lessonId,
      title: 'Introduction',
      description: 'Course introduction.',
      lessonIndex: 0,
      files: [
        {
          id: '55555555-5555-4555-8555-555555555555',
          url: 'https://example.com/intro.mp4',
          type: 'VIDEO',
        },
      ],
    });
  });
});

function makeEnrollment(progressPercentage = 0) {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    courseId,
    status: 'ACTIVE',
    progressPercentage,
    enrolledAt: null,
    completedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  } as Awaited<ReturnType<EnrollmentsService['findByCourseIdAndUserId']>>;
}
