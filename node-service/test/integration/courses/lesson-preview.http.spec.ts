import {
  type INestApplication,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { mkdtemp, unlink, rmdir, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { ResponseFormattingInterceptor } from 'src/common/interceptors/response-formatting.interceptor';
import { LessonMediaStorage } from 'src/core/storage/lesson-media/lesson-media.storage';
import { AuthService } from 'src/features/auth/services/auth.service';
import { LessonMediaContentController } from 'src/features/courses/controllers/lesson-media.controller';
import { PublicCoursesController } from 'src/features/courses/controllers/public-courses.controller';
import { FILE_MEDIA_REPOSITORY } from 'src/features/courses/repositories/file-media.repository.token';
import { LessonMediaService } from 'src/features/courses/services/lesson-media.service';
import { LEARNING_COURSE_V2_REPOSITORY } from 'src/features/learning/repositories/learning-course-v2.repository.token';
import { LearningCoursesV2Service } from 'src/features/learning/services/learning-courses-v2.service';

jest.mock(
  'generated/prisma/client',
  () => ({ Prisma: {}, PrismaClient: class {} }),
  { virtual: true },
);

describe('Public lesson previews', () => {
  const sectionId = '33333333-3333-4333-8333-333333333333';
  const fileId = '55555555-5555-4555-8555-555555555555';
  const fileUrl = `/lesson-media/${fileId}`;
  const media = {
    id: fileId,
    courseId: 'course',
    lessonId: 'second',
    sectionId,
    visibleToLearners: true,
    localStorageKey: 'uploads/video.mp4',
    type: 'VIDEO',
    mimeType: 'video/mp4',
    filename: 'video.mp4',
  };
  const findLocal = jest.fn();
  const open = jest.fn();
  const openVideoAsset = jest.fn();
  const getSessionPrincipal = jest.fn();
  const lessons = {
    findPublishedCourseIdBySlug: jest.fn(),
    existsSectionForLearning: jest.fn(),
    findLessons: jest.fn(),
    findFirstLessonIds: jest.fn(),
    findFirstLessonDetails: jest.fn(),
  };
  let app: INestApplication<Server>;
  let directory: string;
  let path: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PublicCoursesController, LessonMediaContentController],
      providers: [
        LearningCoursesV2Service,
        LessonMediaService,
        { provide: LEARNING_COURSE_V2_REPOSITORY, useValue: lessons },
        { provide: FILE_MEDIA_REPOSITORY, useValue: { findLocal } },
        { provide: LessonMediaStorage, useValue: { open, openVideoAsset } },
        { provide: AuthService, useValue: { getSessionPrincipal } },
      ],
    })
      .useMocker(() => ({}))
      .compile();
    app = module.createNestApplication<INestApplication<Server>>();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    app.useGlobalInterceptors(
      new ResponseFormattingInterceptor(app.get(Reflector)),
    );
    await app.init();
    directory = await mkdtemp(join(tmpdir(), 'lesson-preview-'));
    path = join(directory, 'sample.mp4');
    await writeFile(path, '0123456789');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    findLocal.mockResolvedValue(media);
    open.mockResolvedValue({ path });
    lessons.findFirstLessonIds.mockResolvedValue(['first', 'second']);
  });

  afterAll(async () => {
    await app?.close();
    if (path) await unlink(path);
    if (directory) await rmdir(directory);
  });

  it('returns a working preview URL and rechecks eligibility on each byte range', async () => {
    const lesson = {
      id: 'second',
      title: 'Setup',
      lessonIndex: 0,
      description: 'Install',
    };
    lessons.findPublishedCourseIdBySlug.mockResolvedValue('course');
    lessons.existsSectionForLearning.mockResolvedValue(true);
    lessons.findLessons.mockResolvedValue({ data: [lesson], total: 1 });
    lessons.findFirstLessonDetails.mockResolvedValue([
      {
        ...lesson,
        skills: [],
        files: [
          {
            id: fileId,
            type: 'VIDEO',
            isLocal: true,
            url: fileUrl + '/content',
          },
        ],
      },
    ]);
    const http = request(app.getHttpServer());
    await http
      .get(
        `/api/v1/courses/public/basics/curriculum/sections/${sectionId}/lessons`,
      )
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          success: true,
          data: {
            data: [
              {
                ...lesson,
                files: [
                  { id: fileId, type: 'VIDEO', url: fileUrl + '/preview' },
                ],
              },
            ],
          },
        });
      });
    expect(lessons.findPublishedCourseIdBySlug).toHaveBeenCalledWith('basics');
    const preview = '/api/v1' + fileUrl + '/preview';
    await http
      .get(preview)
      .set('Range', 'bytes=2-5')
      .expect(206)
      .expect('Content-Range', 'bytes 2-5/10')
      .expect('Cache-Control', 'private, no-store')
      .expect('Content-Type', 'video/mp4');
    expect(lessons.findFirstLessonIds).toHaveBeenCalledWith('course', 2);
    expect(getSessionPrincipal).not.toHaveBeenCalled();
    lessons.findFirstLessonIds.mockResolvedValue(['first', 'third']);
    await http.get(preview).set('Range', 'bytes=6-9').expect(404);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('checks preview access on the playlist and each segment and protects private thumbnails', async () => {
    const http = request(app.getHttpServer());
    const base = '/api/v1' + fileUrl;
    openVideoAsset.mockResolvedValue({
      path,
      mimeType: 'application/vnd.apple.mpegurl',
    });
    await http
      .head(base + '/preview/hls/master.m3u8')
      .expect(200)
      .expect('Content-Type', /mpegurl/);
    expect(openVideoAsset).toHaveBeenCalledWith(
      media.localStorageKey,
      'master.m3u8',
    );
    lessons.findFirstLessonIds.mockResolvedValue(['first', 'third']);
    await http.get(base + '/preview/hls/360-000000.ts').expect(404);
    getSessionPrincipal.mockRejectedValue(new UnauthorizedException());
    await http.get(base + '/content/hls/thumbnail.jpg').expect(401);
    expect(openVideoAsset).toHaveBeenCalledTimes(1);
  });

  it('serves preview documents as downloads', async () => {
    findLocal.mockResolvedValue({
      ...media,
      type: 'DOCUMENT',
      mimeType: 'application/pdf',
      filename: 'intro.pdf',
    });
    await request(app.getHttpServer())
      .get('/api/v1' + fileUrl + '/preview')
      .expect(200)
      .expect('Content-Disposition', 'attachment; filename="intro.pdf"')
      .expect('Content-Type', 'application/pdf');
  });

  it('rejects unavailable, hidden and malformed file requests before opening storage', async () => {
    const http = request(app.getHttpServer());
    findLocal
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...media, visibleToLearners: false });
    await http.get('/api/v1' + fileUrl + '/preview').expect(404);
    await http.get('/api/v1' + fileUrl + '/preview').expect(404);
    await http.get('/api/v1/lesson-media/invalid/preview').expect(400);
    expect(open).not.toHaveBeenCalled();
  });

  it('still requires authentication on the original content route', async () => {
    getSessionPrincipal.mockRejectedValue(new UnauthorizedException());
    await request(app.getHttpServer())
      .get('/api/v1' + fileUrl + '/content')
      .expect(401);
    expect(findLocal).not.toHaveBeenCalled();
  });
});
