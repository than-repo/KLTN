export const COURSE_STREAK_REPOSITORY = Symbol('COURSE_STREAK_REPOSITORY');

export interface CourseStreakScope {
  learnerId: string;
  courseId: string;
}

export interface CourseStudyDay {
  activityDate: Date;
  activeMilliseconds: number;
}

export interface CourseStudyHeartbeat extends CourseStudyDay {
  heartbeatAt: Date;
  heartbeatCursor: string;
}

export interface CourseStudyHeartbeatWrite {
  today: CourseStudyHeartbeat;
  previousDay?: CourseStudyDay;
}

export type CourseStreakAccessFailure = 'enrollment' | 'course' | 'lesson';

export interface ICourseStreakRepository {
  findStudyDays(
    scope: CourseStreakScope,
    today: Date,
    targetMilliseconds: number,
  ): Promise<CourseStudyDay[] | Exclude<CourseStreakAccessFailure, 'lesson'>>;

  writeHeartbeat(
    scope: CourseStreakScope,
    lessonId: string,
    decide: (latest: CourseStudyHeartbeat | null) => CourseStudyHeartbeatWrite,
  ): Promise<CourseStudyHeartbeat | CourseStreakAccessFailure>;
}
