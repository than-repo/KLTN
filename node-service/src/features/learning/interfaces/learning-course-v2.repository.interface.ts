import { Difficulty } from 'generated/prisma/enums';
import type { MediaTypeModel } from './learning-course.repository.interface';

export interface LearningPaginationParams {
  offset: number;
  limit: number;
}

export interface PaginatedLearningRepositoryResult<T> {
  data: T[];
  total: number;
}

export interface LearningCourseOverviewModel {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  thumbnailUrl: string | null;
  contentSummary: {
    sectionCount: number;
    lessonCount: number;
  };
}

export interface LearningSectionSummaryModel {
  id: string;
  title: string;
  description: string | null;
  sectionIndex: number;
  lessonCount: number;
}

export interface LearningLessonSummaryModel {
  id: string;
  title: string;
  description: string | null;
  lessonIndex: number;
  fileCount: number;
}

export interface LearningSyllabusSectionModel {
  id: string;
  title: string;
  lessons: Pick<LearningLessonSummaryModel, 'id' | 'title'>[];
}

export interface LearningLessonDetailModel {
  id: string;
  title: string;
  description: string | null;
  lessonIndex: number;
  files: LearningFileV2Model[];
  //skills
  skills: LearningSkillModel[];
}

export interface LearningFileV2Model {
  id: string;
  url: string;
  type: MediaTypeModel;
  isLocal: boolean;
}

//apply skills
export interface LearningSkillModel {
  id: string;
  canonicalName: string;
  description: string | null;
  aliases: string[] | null;
  difficulty: Difficulty;
}

export interface LearnerLessonCompletionModel {
  lessonId: string;
  firstCompletedAt: Date;
  lastCompletedAt: Date;
}

export interface ILearningCourseV2Repository {
  findPublishedCourseIdBySlug(slug: string): Promise<string | null>;

  findFirstLessonIds(courseId: string, limit: number): Promise<string[]>;

  findFirstLessonDetails(
    courseId: string,
    limit: number,
  ): Promise<LearningLessonDetailModel[]>;

  existsCourseForLearning(courseId: string): Promise<boolean>;

  existsSectionForLearning(
    courseId: string,
    sectionId: string,
  ): Promise<boolean>;

  findCourseOverview(
    courseId: string,
  ): Promise<LearningCourseOverviewModel | null>;
  findSyllabus(
    courseId: string,
  ): Promise<LearningSyllabusSectionModel[] | null>;

  findSections(
    courseId: string,
    params: LearningPaginationParams,
  ): Promise<PaginatedLearningRepositoryResult<LearningSectionSummaryModel>>;

  findLessons(
    courseId: string,
    sectionId: string,
    params: LearningPaginationParams,
  ): Promise<PaginatedLearningRepositoryResult<LearningLessonSummaryModel>>;

  findLessonDetail(
    courseId: string,
    lessonId: string,
  ): Promise<LearningLessonDetailModel | null>;

  recordLessonCompletion(
    learnerId: string,
    courseId: string,
    lessonId: string,
    completedAt: Date,
  ): Promise<LearnerLessonCompletionModel | null>;
}
