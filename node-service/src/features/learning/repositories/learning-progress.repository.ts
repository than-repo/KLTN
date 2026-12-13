import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import type {
  ILearningProgressRepository,
  LearningProgressKey,
  LearningProgressWriteKey,
  LearningWriteAccessFailure,
  LessonPlaybackRecord,
  LessonProgressRecord,
  PlaybackWriteResult,
  SavePlaybackInput,
  VisitWriteResult,
} from '../interfaces/learning-progress.repository.interface';

@Injectable()
export class LearningProgressRepository implements ILearningProgressRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findEnrollmentId(
    learnerId: string,
    courseId: string,
  ): Promise<string | null> {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        userId: learnerId,
        courseId,
        isActive: true,
        deletedAt: null,
        status: { in: ['ACTIVE', 'COMPLETED'] },
        certificate: null,
        user: { isActive: true, role: 'LEARNER' },
      },
      select: { id: true },
    });
    return enrollment?.id ?? null;
  }

  async existsLesson(
    courseId: string,
    lessonId: string,
    db: Pick<Prisma.TransactionClient, 'lesson'> = this.prisma,
  ): Promise<boolean> {
    const lesson = await db.lesson.findFirst({
      where: {
        ...LearningProgressRepository.visibleLessons(courseId),
        id: lessonId,
      },
      select: { id: true },
    });
    return lesson !== null;
  }

  async findCourseLessons(
    courseId: string,
    learnerId: string,
    enrollmentId: string,
  ): Promise<LessonProgressRecord[]> {
    return LearningProgressRepository.readCourseLessons(
      this.prisma,
      courseId,
      learnerId,
      enrollmentId,
    );
  }

  static async readCourseLessons(
    db: Pick<Prisma.TransactionClient, 'lesson'>,
    courseId: string,
    learnerId: string,
    enrollmentId: string,
  ): Promise<LessonProgressRecord[]> {
    const lessons = await db.lesson.findMany({
      where: this.visibleLessons(courseId),
      orderBy: [
        { section: { sectionIndex: 'asc' } },
        { lessonIndex: 'asc' },
        { id: 'asc' },
      ],
      select: {
        id: true,
        skills: {
          where: { courseId, isActive: true, deletedAt: null },
          select: {
            learnerAdaptiveLists: {
              where: { learnerId, courseId, lastOkayAt: { not: null } },
              select: { skillId: true },
            },
          },
        },
        learnerCompletions: {
          where: { learnerId },
          select: { lastCompletedAt: true },
        },
        progress: {
          where: { enrollmentId },
          select: { completedAt: true, lastOpenedAt: true },
        },
      },
    });
    return lessons.map(({ id, skills, learnerCompletions, progress }) => ({
      id,
      skills: skills.map(({ learnerAdaptiveLists }) => ({
        attained: learnerAdaptiveLists.length > 0,
      })),
      completedAt:
        learnerCompletions[0]?.lastCompletedAt ??
        progress[0]?.completedAt ??
        null,
      lastOpenedAt: progress[0]?.lastOpenedAt ?? null,
    }));
  }

  async findLessonProgress(
    key: LearningProgressKey,
    learnerId: string,
    mediaId?: string,
  ): Promise<LessonPlaybackRecord> {
    const [progress, completion, video] = await Promise.all([
      this.prisma.lessonProgress.findUnique({
        where: { enrollmentId_lessonId: key },
      }),
      this.prisma.learnerLessonCompletion.findUnique({
        where: { learnerId_lessonId: { learnerId, lessonId: key.lessonId } },
        select: { lastCompletedAt: true },
      }),
      mediaId
        ? this.prisma.fileMedia.findFirst({
            where: {
              id: mediaId,
              lessonId: key.lessonId,
              type: 'VIDEO',
              deletedAt: null,
            },
            select: { updatedAt: true },
          })
        : null,
    ]);
    const mediaVersion = video?.updatedAt ?? null;
    const playbackRevision = progress?.playbackRevision ?? 0;
    const playback =
      mediaId &&
      mediaVersion &&
      progress?.playbackMediaId === mediaId &&
      progress.playbackMediaVersion?.getTime() === mediaVersion.getTime() &&
      progress.playbackPositionSeconds !== null
        ? {
            mediaId,
            mediaVersion,
            positionSeconds: progress.playbackPositionSeconds,
            revision: playbackRevision,
          }
        : null;
    return {
      completedAt: completion?.lastCompletedAt ?? progress?.completedAt ?? null,
      mediaVersion,
      playback,
      playbackRevision,
    };
  }

  visit(key: LearningProgressWriteKey): Promise<VisitWriteResult> {
    return this.prisma.$transaction(
      async (tx) => {
        const accessFailure = await this.checkWriteAccess(tx, key);
        if (accessFailure) return accessFailure;
        const { enrollmentId, lessonId } = key;
        await tx.$executeRaw`
        INSERT INTO lesson_progress (enrollment_id, lesson_id, last_opened_at)
        VALUES (${enrollmentId}, ${lessonId}, UTC_TIMESTAMP(3))
        ON DUPLICATE KEY UPDATE last_opened_at = UTC_TIMESTAMP(3)
      `;
        return 'saved';
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  savePlayback(
    access: LearningProgressWriteKey,
    input: SavePlaybackInput,
  ): Promise<PlaybackWriteResult> {
    const key = {
      enrollmentId: access.enrollmentId,
      lessonId: access.lessonId,
    };
    return this.prisma.$transaction(
      async (tx) => {
        const accessFailure = await this.checkWriteAccess(tx, access);
        if (accessFailure) return accessFailure;
        const [video] = await tx.$queryRaw<{ updatedAt: Date }[]>`
        SELECT updatedAt FROM file_media
        WHERE id = ${input.mediaId} AND lessonId = ${key.lessonId} AND deletedAt IS NULL AND type = 'VIDEO'
        FOR UPDATE
      `;
        if (!video) return 'video';
        const progress = await tx.lessonProgress.findUnique({
          where: { enrollmentId_lessonId: key },
          select: { playbackRevision: true },
        });
        const revision = progress?.playbackRevision ?? 0;
        if (
          revision !== input.expectedRevision ||
          video.updatedAt.getTime() !== input.mediaVersion.getTime() ||
          revision === 4_294_967_295
        ) {
          return 'conflict';
        }
        const data = {
          playbackMediaId: input.mediaId,
          playbackMediaVersion: video.updatedAt,
          playbackPositionSeconds: input.positionSeconds,
          playbackRevision: revision + 1,
        };
        await tx.lessonProgress.upsert({
          where: { enrollmentId_lessonId: key },
          create: { ...key, ...data },
          update: data,
        });
        return {
          mediaId: input.mediaId,
          mediaVersion: video.updatedAt,
          positionSeconds: input.positionSeconds,
          revision: data.playbackRevision,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async checkWriteAccess(
    tx: Prisma.TransactionClient,
    { enrollmentId, lessonId, learnerId, courseId }: LearningProgressWriteKey,
  ): Promise<LearningWriteAccessFailure | null> {
    const [enrollment] = await tx.$queryRaw<{ id: string }[]>`
      SELECT e.id FROM enrollments e
      WHERE e.id = ${enrollmentId} AND e.isActive = TRUE AND e.deletedAt IS NULL
        AND e.userId = ${learnerId} AND e.courseId = ${courseId}
        AND e.status IN ('ACTIVE', 'COMPLETED')
        AND NOT EXISTS (
          SELECT 1 FROM course_certificates c WHERE c.enrollmentId = e.id
        )
        AND EXISTS (
          SELECT 1 FROM users u WHERE u.id = e.userId AND u.isActive = TRUE AND u.role = 'LEARNER'
        )
      FOR UPDATE
    `;
    if (!enrollment) return 'enrollment';
    return (await this.existsLesson(courseId, lessonId, tx)) ? null : 'lesson';
  }

  private static visibleLessons(courseId: string): Prisma.LessonWhereInput {
    return {
      isActive: true,
      deletedAt: null,
      section: {
        courseId,
        isActive: true,
        deletedAt: null,
        course: { status: 'PUBLISHED', isActive: true, deletedAt: null },
      },
    };
  }
}
