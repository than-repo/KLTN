import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { LearningCourseProgressDto } from '../dtos/v2/learning-progress.dto';
import type { ILearningCourseV2Repository } from '../interfaces/learning-course-v2.repository.interface';
import {
  LEARNING_PROGRESS_REPOSITORY,
  type ILearningProgressRepository,
  type LearningWriteAccessFailure,
  type LessonProgressRecord,
  type SavePlaybackInput,
} from '../interfaces/learning-progress.repository.interface';
import { LEARNING_COURSE_V2_REPOSITORY } from '../repositories/learning-course-v2.repository.token';

@Injectable()
export class LearningProgressService {
  constructor(
    @Inject(LEARNING_PROGRESS_REPOSITORY)
    private readonly progress: ILearningProgressRepository,
    @Inject(LEARNING_COURSE_V2_REPOSITORY)
    private readonly courses: Pick<
      ILearningCourseV2Repository,
      'existsCourseForLearning'
    >,
  ) {}

  async getCourseProgress(
    learnerId: string,
    courseId: string,
  ): Promise<LearningCourseProgressDto> {
    const enrollmentId = await this.requireAccess(learnerId, courseId);
    const lessons = await this.progress.findCourseLessons(
      courseId,
      learnerId,
      enrollmentId,
    );
    const completedLessonIds = lessons
      .filter((lesson) => this.isCompleted(lesson))
      .map(({ id }) => id);
    const totalLessons = lessons.length;
    const completedLessons = completedLessonIds.length;
    let lastVisited: LessonProgressRecord | undefined;
    for (const lesson of lessons) {
      if (
        lesson.lastOpenedAt &&
        (!lastVisited?.lastOpenedAt ||
          lesson.lastOpenedAt > lastVisited.lastOpenedAt)
      ) {
        lastVisited = lesson;
      }
    }
    return {
      completedLessons,
      totalLessons,
      completedLessonIds,
      progressPercentage: totalLessons
        ? (completedLessons * 100) / totalLessons
        : 0,
      resumeLessonId: lastVisited?.id ?? null,
    };
  }

  async getLessonProgress(
    learnerId: string,
    courseId: string,
    lessonId: string,
    mediaId?: string,
  ) {
    const enrollmentId = await this.requireLessonAccess(
      learnerId,
      courseId,
      lessonId,
    );
    return this.progress.findLessonProgress(
      { enrollmentId, lessonId },
      learnerId,
      mediaId,
    );
  }

  async visit(
    learnerId: string,
    courseId: string,
    lessonId: string,
  ): Promise<void> {
    const enrollmentId = await this.requireAccess(learnerId, courseId);
    const result = await this.progress.visit({
      enrollmentId,
      lessonId,
      learnerId,
      courseId,
    });
    if (result !== 'saved') this.rejectLessonAccess(result);
  }

  async savePlayback(
    learnerId: string,
    courseId: string,
    lessonId: string,
    input: SavePlaybackInput,
  ) {
    const enrollmentId = await this.requireAccess(learnerId, courseId);
    const result = await this.progress.savePlayback(
      { enrollmentId, lessonId, learnerId, courseId },
      input,
    );
    if (result === 'enrollment' || result === 'lesson')
      this.rejectLessonAccess(result);
    if (result === 'video')
      throw new NotFoundException('Video is unavailable.');
    if (result === 'conflict')
      throw new ConflictException(
        'The video or its saved position has changed.',
      );
    return result;
  }

  private isCompleted(lesson: LessonProgressRecord): boolean {
    return lesson.skills.length
      ? lesson.skills.every(({ attained }) => attained)
      : lesson.completedAt !== null;
  }

  private async requireAccess(
    learnerId: string,
    courseId: string,
  ): Promise<string> {
    const enrollmentId = await this.progress.findEnrollmentId(
      learnerId,
      courseId,
    );
    if (!enrollmentId) this.forbidAccess();
    if (!(await this.courses.existsCourseForLearning(courseId))) {
      throw new NotFoundException('Course is unavailable.');
    }
    return enrollmentId;
  }

  private async requireLessonAccess(
    learnerId: string,
    courseId: string,
    lessonId: string,
  ): Promise<string> {
    const enrollmentId = await this.requireAccess(learnerId, courseId);
    if (!(await this.progress.existsLesson(courseId, lessonId))) {
      throw new NotFoundException('Lesson is unavailable.');
    }
    return enrollmentId;
  }

  private forbidAccess(): never {
    throw new ForbiddenException('You do not have access to this course.');
  }

  private rejectLessonAccess(result: LearningWriteAccessFailure): never {
    if (result === 'enrollment') this.forbidAccess();
    throw new NotFoundException('Lesson is unavailable.');
  }
}
