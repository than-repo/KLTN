export type LearningMediaType =
  | "VIDEO"
  | "DOCUMENT"
  | "IMAGE"
  | "AUDIO"
  | "OTHER";

export type LearningFile = {
  id: string;
  type: LearningMediaType;
  url: string;
};

export type LearningSkill = {
  id: string;
  canonicalName: string;
  description: string | null;
  aliases: string[] | null;
  difficulty: "EASY" | "MEDIUM" | "HARD";
};

export type LearningLesson = {
  description?: string | null;
  files: LearningFile[];
  id: string;
  lessonIndex: number;
  title: string;
  skills?: LearningSkill[];
};

export type LearningSection = {
  description?: string | null;
  id: string;
  lessons: LearningLesson[];
  sectionIndex: number;
  title: string;
};

export type CourseLearningResponse = {
  id: string;
  sections: LearningSection[];
  shortDescription: string;
  slug: string;
  thumbnailUrl?: string | null;
  title: string;
};

export type LearningPaginationMeta = {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  limit: number;
  page: number;
  total: number;
  totalPages: number;
};

export type LearningPaginationQuery = {
  limit?: number;
  page?: number;
};

export type LearningCourseOverview = {
  contentSummary: {
    lessonCount: number;
    sectionCount: number;
  };
  id: string;
  progressPercentage: number;
  shortDescription: string;
  slug: string;
  thumbnailUrl?: string | null;
  title: string;
};

export type LearningSectionSummary = {
  description?: string | null;
  id: string;
  lessonCount: number;
  sectionIndex: number;
  title: string;
};

export type LearningLessonSummary = {
  description?: string | null;
  fileCount: number;
  id: string;
  lessonIndex: number;
  title: string;
  skillCount?: number;
  skills?: LearningSkill[];
};

export type LearningLessonDetail = LearningLesson;

export type LearningLessonProgress = {
  completedAt: string | null;
  mediaVersion: string | null;
  playback: LearningPlayback | null;
  playbackRevision: number;
};

export type LearningPlayback = {
  mediaId: string;
  mediaVersion: string;
  positionSeconds: number;
  revision: number;
};

export type LearningCompletion = {
  completedAt: string | null;
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
};

export type LearningCourseProgress = {
  completedLessonIds: string[];
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
  resumeLessonId: string | null;
};

export type LearningSectionsResponse = {
  data: LearningSectionSummary[];
  meta: LearningPaginationMeta;
};

export type LearningSectionLessonsResponse = {
  data: LearningLessonSummary[];
  meta: LearningPaginationMeta;
};

export type LearningAssessmentType = "QUIZ";

export type LearningAssessmentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type LearningAssessment = {
  id: string;
  afterLesson?: string | null;
  afterLessonId?: string | null;
  title: string;
  description?: string | null;
  type: LearningAssessmentType;

  order: number;
  totalPoints: number;
  passingScore?: number | null;

  maxAttempts?: number | null;
  timeLimitMinutes?: number | null;

  availableFrom?: string | null;
  availableUntil?: string | null;
};

export type LearningCourse = {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;

  sections: LearningSection[];

  /**
   * Course-level assessments.
   * These do not belong to a section or lesson.
   */
  assessments: LearningAssessment[];
};
