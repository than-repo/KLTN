import type {
  MasteryQueueKey,
  SkillClassification,
} from './mastery-job.repository.interface';

export interface AdaptiveSkillRecord {
  id: string;
  canonicalName: string;
  parentId: string | null;
  classification: SkillClassification | null;
}

export interface LinkedLessonRecord {
  id: string;
  title: string;
  sectionIndex: number;
  lessonIndex: number;
  skillIds: string[];
  firstCompletedAt: Date | null;
  lastCompletedAt: Date | null;
}

export interface AdaptiveCourseRecord {
  skills: AdaptiveSkillRecord[];
  /** Visible lessons in curriculum order. */
  lessons: LinkedLessonRecord[];
}

export interface IAdaptiveLearningReadRepository {
  findCoursePath(queue: MasteryQueueKey): Promise<AdaptiveCourseRecord | null>;
}

export type AdaptiveAttemptMasteryStatus =
  'PENDING' | 'COMPLETED' | 'FAILED' | 'NOT_QUEUED' | 'INELIGIBLE';

export interface IAdaptiveAttemptReadRepository {
  findAttemptMasteryStatus(
    queue: MasteryQueueKey,
    attemptId: string,
  ): Promise<AdaptiveAttemptMasteryStatus | null>;
}
