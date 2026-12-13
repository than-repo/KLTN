export const LEARNING_PROGRESS_REPOSITORY = Symbol(
  'LEARNING_PROGRESS_REPOSITORY',
);

export interface LearningProgressKey {
  enrollmentId: string;
  lessonId: string;
}

export interface LearningProgressWriteKey extends LearningProgressKey {
  learnerId: string;
  courseId: string;
}

export interface PlaybackCheckpoint {
  mediaId: string;
  mediaVersion: Date;
  positionSeconds: number;
  revision: number;
}

export type SavePlaybackInput = Omit<PlaybackCheckpoint, 'revision'> & {
  expectedRevision: number;
};

export interface LessonProgressRecord {
  id: string;
  skills: { attained: boolean }[];
  lastOpenedAt: Date | null;
  completedAt: Date | null;
}

export interface LessonPlaybackRecord {
  completedAt: Date | null;
  mediaVersion: Date | null;
  playback: PlaybackCheckpoint | null;
  playbackRevision: number;
}

export type LearningWriteAccessFailure = 'enrollment' | 'lesson';
export type VisitWriteResult = 'saved' | LearningWriteAccessFailure;
export type PlaybackWriteResult =
  PlaybackCheckpoint | LearningWriteAccessFailure | 'video' | 'conflict';

export interface ILearningProgressRepository {
  findEnrollmentId(learnerId: string, courseId: string): Promise<string | null>;
  existsLesson(courseId: string, lessonId: string): Promise<boolean>;
  findCourseLessons(
    courseId: string,
    learnerId: string,
    enrollmentId: string,
  ): Promise<LessonProgressRecord[]>;
  findLessonProgress(
    key: LearningProgressKey,
    learnerId: string,
    mediaId?: string,
  ): Promise<LessonPlaybackRecord>;
  visit(key: LearningProgressWriteKey): Promise<VisitWriteResult>;
  savePlayback(
    key: LearningProgressWriteKey,
    input: SavePlaybackInput,
  ): Promise<PlaybackWriteResult>;
}
