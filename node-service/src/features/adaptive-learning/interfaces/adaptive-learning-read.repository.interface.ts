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
  sectionId: string;
  sectionTitle: string;
  sectionIndex: number;
  lessonIndex: number;
  skillIds: string[];
  firstCompletedAt: Date | null;
  lastCompletedAt: Date | null;
}

export interface AdaptiveAssessmentRecord {
  id: string;
  title: string;
  afterLessonId: string | null;
  isCertificateQuiz: boolean;
  availableFrom: Date | null;
  availableUntil: Date | null;
}

export interface AdaptiveCourseRecord {
  skills: AdaptiveSkillRecord[];
  /** Visible lessons in curriculum order. */
  lessons: LinkedLessonRecord[];
  assessments: AdaptiveAssessmentRecord[];
  submittedAssessmentIds: ReadonlySet<string>;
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
