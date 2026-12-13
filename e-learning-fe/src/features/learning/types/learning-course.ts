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

export type LearningLessonSummary = {
  description?: string | null;
  fileCount: number;
  id: string;
  lessonIndex: number;
  title: string;
  skillCount?: number;
  skills?: LearningSkill[];
};

export type LearningSyllabus = {
  sections: {
    id: string;
    title: string;
    lessons: Pick<LearningLessonSummary, "id" | "title">[];
  }[];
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
  lessonId: string;
  firstCompletedAt: string;
  lastCompletedAt: string;
};

export type AdaptivePathAssessment = {
  id: string;
  title: string;
  isCertificateQuiz: boolean;
};

export type AdaptivePathLesson = {
  id: string;
  title: string;
  lessonIndex: number;
  reasons: {
    skillId: string;
    skillName: string;
    action: "BUILD_SKILL" | "REFRESH_SKILL";
  }[];
  relatedLessons: { lessonId: string; title: string }[];
  assessments: AdaptivePathAssessment[];
};

export type AdaptiveLearningPath = {
  mode: "INITIAL" | "ADAPTIVE";
  nextLessons: { lessonId: string }[];
  sections: {
    id: string;
    title: string;
    sectionIndex: number;
    lessons: AdaptivePathLesson[];
  }[];
  courseAssessments: AdaptivePathAssessment[];
  pendingAssessments?: AdaptivePathAssessment[];
};

export type LearningCourseProgress = {
  completedLessonIds: string[];
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
  resumeLessonId: string | null;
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
