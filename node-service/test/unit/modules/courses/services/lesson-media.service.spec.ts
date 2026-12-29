import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MediaTypeEnum, UserRole } from 'generated/prisma/enums';
import type { LessonMediaStorage } from 'src/core/storage/lesson-media/lesson-media.storage';
import type {
  IFileMediaRepository,
  LocalLessonMedia,
} from 'src/features/courses/interfaces/file-media.repository.interface';
import type { CourseAccessService } from 'src/features/courses/services/course-access.service';
import type { CoursesService } from 'src/features/courses/services/courses.service';
import type { FileMediaService } from 'src/features/courses/services/file-media.service';
import { LessonMediaService } from 'src/features/courses/services/lesson-media.service';
import type { EnrollmentsService } from 'src/features/enrollments/services/enrollments.service';
import type { LearningCoursesV2Service } from 'src/features/learning/services/learning-courses-v2.service';

const scope = {
  courseId: 'course',
  sectionId: 'section',
  lessonId: 'lesson',
  instructorId: 'teacher',
};
const learner = { id: 'student', role: UserRole.LEARNER };
const staged = { path: 'staged/upload', originalname: 'demo.mp4', size: 120 };
const asset = {
  key: 'uploads/demo.mp4',
  filename: staged.originalname,
  size: staged.size,
  mimeType: 'video/mp4',
  type: MediaTypeEnum.VIDEO,
};
const media: LocalLessonMedia = {
  id: 'media',
  lessonId: scope.lessonId,
  courseId: scope.courseId,
  sectionId: scope.sectionId,
  localStorageKey: asset.key,
  type: asset.type,
  visibleToLearners: true,
  mimeType: asset.mimeType,
  filename: asset.filename,
  url: '/lesson-media/media/content',
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

function setup() {
  const files: jest.Mocked<
    Pick<IFileMediaRepository, 'findLocal' | 'findById' | 'createLocal'>
  > = {
    findLocal: jest.fn().mockResolvedValue(media),
    findById: jest.fn().mockResolvedValue(null),
    createLocal: jest.fn().mockResolvedValue(media),
  };
  const storage: jest.Mocked<
    Pick<
      LessonMediaStorage,
      'open' | 'store' | 'removeStagedFile' | 'removeUpload' | 'queueVideo'
    >
  > = {
    open: jest.fn().mockResolvedValue({ path: 'stored/video', size: 120 }),
    store: jest.fn().mockResolvedValue(asset),
    removeStagedFile: jest.fn().mockResolvedValue(undefined),
    removeUpload: jest.fn().mockResolvedValue(undefined),
    queueVideo: jest.fn().mockResolvedValue(undefined),
  };
  const access: jest.Mocked<
    Pick<CourseAccessService, 'ensureInstructorCanManageLesson'>
  > = { ensureInstructorCanManageLesson: jest.fn() };
  const courses: jest.Mocked<Pick<CoursesService, 'canEditCourse'>> = {
    canEditCourse: jest.fn().mockResolvedValue(true),
  };
  const enrollments: jest.Mocked<
    Pick<EnrollmentsService, 'hasActiveEnrollment'>
  > = { hasActiveEnrollment: jest.fn().mockResolvedValue(true) };
  const learning: jest.Mocked<
    Pick<LearningCoursesV2Service, 'isPublicPreviewLesson'>
  > = { isPublicPreviewLesson: jest.fn().mockResolvedValue(true) };
  const mapper: jest.Mocked<
    Pick<FileMediaService, 'toOwnerFileMediaResponse'>
  > = { toOwnerFileMediaResponse: jest.fn().mockReturnValue({ id: media.id }) };
  const service = new LessonMediaService(
    files as unknown as IFileMediaRepository,
    storage as unknown as LessonMediaStorage,
    access as unknown as CourseAccessService,
    courses as unknown as CoursesService,
    enrollments as unknown as EnrollmentsService,
    mapper as unknown as FileMediaService,
    learning as unknown as LearningCoursesV2Service,
  );
  return {
    service,
    files,
    storage,
    access,
    courses,
    enrollments,
    learning,
    mapper,
  };
}

describe('LessonMediaService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('checks ownership of the exact lesson and refuses locked courses', async () => {
    const { service, access, courses } = setup();
    courses.canEditCourse.mockResolvedValue(false);
    await expect(service.ensureCanAttach(scope)).rejects.toThrow(
      ConflictException,
    );
    expect(access.ensureInstructorCanManageLesson).toHaveBeenCalledWith(
      'course',
      'teacher',
      'section',
      'lesson',
    );
    expect(courses.canEditCourse).toHaveBeenCalledWith('course');
  });

  it('denies instructor reads outside the lesson they manage', async () => {
    const { service, access, storage } = setup();
    access.ensureInstructorCanManageLesson.mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(
      service.getContent(media.id, { id: 'other', role: UserRole.INSTRUCTOR }),
    ).rejects.toThrow(ForbiddenException);
    expect(access.ensureInstructorCanManageLesson).toHaveBeenCalledWith(
      'course',
      'other',
      'section',
      'lesson',
    );
    expect(storage.open).not.toHaveBeenCalled();
  });

  it.each([
    [false, true],
    [true, false],
  ])(
    'blocks learner reads with visibility %s and active enrollment %s',
    async (visibleToLearners, active) => {
      const { service, files, storage, enrollments } = setup();
      files.findLocal.mockResolvedValue({ ...media, visibleToLearners });
      enrollments.hasActiveEnrollment.mockResolvedValue(active);
      await expect(service.getContent(media.id, learner)).rejects.toThrow(
        ForbiddenException,
      );
      expect(storage.open).not.toHaveBeenCalled();
    },
  );

  it('allows an enrolled learner to download a visible document', async () => {
    const { service, files, storage, enrollments } = setup();
    files.findLocal.mockResolvedValue({
      ...media,
      type: MediaTypeEnum.DOCUMENT,
      filename: 'notes.pdf',
      mimeType: 'application/pdf',
      localStorageKey: 'uploads/notes.pdf',
    });
    storage.open.mockResolvedValue({ path: 'stored/notes', size: 240 });
    await expect(service.getContent(media.id, learner)).resolves.toEqual({
      path: 'stored/notes',
      filename: 'notes.pdf',
      mimeType: 'application/pdf',
      download: true,
    });
    expect(enrollments.hasActiveEnrollment).toHaveBeenCalledWith(
      'student',
      'course',
    );
    expect(storage.open).toHaveBeenCalledWith('uploads/notes.pdf');
  });

  it.each([
    [true, false],
    [false, true],
  ])(
    'hides non-public media from preview (visible %s, preview %s)',
    async (visibleToLearners, preview) => {
      const { service, files, storage, learning } = setup();
      files.findLocal.mockResolvedValue({ ...media, visibleToLearners });
      learning.isPublicPreviewLesson.mockResolvedValue(preview);
      await expect(service.getPreview(media.id)).rejects.toThrow(
        NotFoundException,
      );
      expect(storage.open).not.toHaveBeenCalled();
    },
  );

  it('allows a public video preview without enrollment', async () => {
    const { service, learning, enrollments } = setup();
    await expect(service.getPreview(media.id)).resolves.toEqual({
      path: 'stored/video',
      filename: asset.filename,
      mimeType: asset.mimeType,
      download: false,
    });
    expect(learning.isPublicPreviewLesson).toHaveBeenCalledWith(
      'course',
      'lesson',
    );
    expect(enrollments.hasActiveEnrollment).not.toHaveBeenCalled();
  });

  it('discards empty staged files before storage', async () => {
    const { service, storage } = setup();
    await expect(
      service.upload(scope, { ...staged, size: 0 }, asset.type),
    ).rejects.toThrow(BadRequestException);
    expect(storage.removeStagedFile).toHaveBeenCalledWith(staged.path);
    expect(storage.store).not.toHaveBeenCalled();
  });

  it('removes an uncommitted upload if the lesson becomes locked', async () => {
    const { service, files, storage } = setup();
    files.createLocal.mockResolvedValue(null);
    await expect(service.upload(scope, staged, asset.type)).rejects.toThrow(
      ConflictException,
    );
    const [, id] = storage.store.mock.calls[0];
    expect(files.findById).toHaveBeenCalledWith(id);
    expect(storage.removeUpload).toHaveBeenCalledWith(asset.key);
    expect(storage.removeStagedFile).toHaveBeenCalledWith(staged.path);
    expect(storage.queueVideo).not.toHaveBeenCalled();
  });

  it('preserves committed files if response mapping fails', async () => {
    const { service, files, storage, mapper } = setup();
    const error = new Error('Mapping failed');
    mapper.toOwnerFileMediaResponse.mockImplementation(() => {
      throw error;
    });
    files.findById.mockResolvedValue(media);
    await expect(service.upload(scope, staged, asset.type)).rejects.toBe(error);
    expect(storage.removeUpload).not.toHaveBeenCalled();
    expect(storage.removeStagedFile).toHaveBeenCalledWith(staged.path);
  });

  it('keeps a successful MP4 attachment when video processing is unavailable', async () => {
    const { service, storage, files, mapper } = setup();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    storage.queueVideo.mockRejectedValue(new Error('Queue unavailable'));
    await expect(service.upload(scope, staged, asset.type)).resolves.toEqual({
      id: media.id,
    });
    const [, id] = storage.store.mock.calls[0];
    expect(files.createLocal).toHaveBeenCalledWith(
      scope,
      expect.objectContaining({
        id,
        lessonId: scope.lessonId,
        localStorageKey: asset.key,
        url: '/lesson-media/' + id + '/content',
      }),
    );
    expect(mapper.toOwnerFileMediaResponse).toHaveBeenCalledWith(media);
    expect(storage.queueVideo).toHaveBeenCalledWith(asset.key);
    expect(storage.removeUpload).not.toHaveBeenCalled();
    expect(storage.removeStagedFile).toHaveBeenCalledWith(staged.path);
  });
});
