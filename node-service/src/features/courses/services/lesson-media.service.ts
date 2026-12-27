import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MediaTypeEnum, UserRole } from 'generated/prisma/enums';
import {
  LessonMediaStorage,
  type StagedLessonFile,
} from '../../../core/storage/lesson-media/lesson-media.storage';
import { EnrollmentsService } from '../../enrollments/services/enrollments.service';
import { LearningCoursesV2Service } from '../../learning/services/learning-courses-v2.service';
import type {
  IFileMediaRepository,
  LessonMediaScope,
  LocalLessonMedia,
} from '../interfaces/file-media.repository.interface';
import { FILE_MEDIA_REPOSITORY } from '../repositories/file-media.repository.token';
import { CourseAccessService } from './course-access.service';
import { CoursesService } from './courses.service';
import { FileMediaService } from './file-media.service';

@Injectable()
export class LessonMediaService {
  private readonly logger = new Logger(LessonMediaService.name);

  constructor(
    @Inject(FILE_MEDIA_REPOSITORY)
    private readonly files: IFileMediaRepository,
    private readonly storage: LessonMediaStorage,
    private readonly courseAccess: CourseAccessService,
    private readonly courses: CoursesService,
    private readonly enrollments: EnrollmentsService,
    private readonly fileMedia: FileMediaService,
    private readonly learningCourses: LearningCoursesV2Service,
  ) {}

  async ensureCanAttach(scope: LessonMediaScope) {
    await this.courseAccess.ensureInstructorCanManageLesson(
      scope.courseId,
      scope.instructorId,
      scope.sectionId,
      scope.lessonId,
    );
    if (!(await this.courses.canEditCourse(scope.courseId))) {
      throw new ConflictException('Course is locked for editing');
    }
  }

  listLibraryVideos() {
    return this.storage.listLibraryVideos();
  }

  async attachLibraryVideo(scope: LessonMediaScope, filename: string) {
    const asset = await this.storage.getLibraryVideo(filename);
    return this.attach(scope, randomUUID(), asset);
  }

  async upload(
    scope: LessonMediaScope,
    file: StagedLessonFile | undefined,
    type: MediaTypeEnum,
  ) {
    if (!file) throw new BadRequestException('Choose one file to upload');
    if (!file.size) {
      await this.storage.removeStagedFile(file.path);
      throw new BadRequestException('The uploaded file is empty');
    }

    const id = randomUUID();
    try {
      const asset = await this.storage.store(file, id, type);
      try {
        const result = await this.attach(scope, id, asset);
        if (asset.mimeType === 'video/mp4') {
          await this.storage.queueVideo(asset.key).catch(() => {
            this.logger.warn(
              `Could not queue video ${id}, keeping original MP4`,
            );
          });
        }
        return result;
      } catch (error) {
        try {
          if (!(await this.files.findById(id))) {
            await this.storage.removeUpload(asset.key);
          }
        } catch {
          this.logger.warn('Could not clean up an uncommitted lesson upload');
        }
        throw error;
      }
    } finally {
      await this.storage.removeStagedFile(file.path).catch(() => {
        this.logger.warn('Could not clean up a staged lesson upload');
      });
    }
  }

  async getPreview(id: string, asset?: string) {
    const file = await this.files.findLocal(id);
    if (
      !file?.mimeType ||
      !file.visibleToLearners ||
      !(await this.learningCourses.isPublicPreviewLesson(
        file.courseId,
        file.lessonId,
      ))
    ) {
      throw new NotFoundException('Lesson media not found');
    }
    return this.openContent(file, file.mimeType, asset);
  }

  async getContent(
    id: string,
    principal: { id: string; role: UserRole },
    asset?: string,
  ) {
    const file = await this.files.findLocal(id);
    if (!file || !file.mimeType)
      throw new NotFoundException('Lesson media not found');

    if (principal.role === UserRole.INSTRUCTOR) {
      await this.courseAccess.ensureInstructorCanManageLesson(
        file.courseId,
        principal.id,
        file.sectionId,
        file.lessonId,
      );
    } else if (
      principal.role !== UserRole.LEARNER ||
      !file.visibleToLearners ||
      !(await this.enrollments.hasActiveEnrollment(principal.id, file.courseId))
    ) {
      throw new ForbiddenException(
        'You do not have access to this lesson media',
      );
    }

    return this.openContent(file, file.mimeType, asset);
  }

  private async openContent(
    file: LocalLessonMedia,
    mimeType: string,
    asset?: string,
  ) {
    const { path } = await this.storage.open(file.localStorageKey);
    if (asset !== undefined)
      return this.storage.openVideoAsset(file.localStorageKey, asset);
    return {
      path,
      filename: file.filename || 'lesson-document',
      mimeType,
      download: file.type === MediaTypeEnum.DOCUMENT,
    };
  }

  private async attach(
    scope: LessonMediaScope,
    id: string,
    asset: Awaited<ReturnType<LessonMediaStorage['store']>>,
  ) {
    const media = await this.files.createLocal(scope, {
      id,
      lessonId: scope.lessonId,
      localStorageKey: asset.key,
      url: '/lesson-media/' + id + '/content',
      filename: asset.filename,
      sizeInBytes: asset.size,
      mimeType: asset.mimeType,
      type: asset.type,
    });
    if (!media) throw new ConflictException('Lesson is no longer editable');
    return this.fileMedia.toOwnerFileMediaResponse(media);
  }
}
