import type {
  MasteryQueueKey,
  SkillClassification,
} from './mastery-job.repository.interface';

export interface AdaptiveSkillRecord {
  id: string;
  canonicalName: string;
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
  lessons: LinkedLessonRecord[];
}

export interface IAdaptiveLearningReadRepository {
  findCoursePath(queue: MasteryQueueKey): Promise<AdaptiveCourseRecord | null>;
}
