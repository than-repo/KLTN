import type { CertificationScope } from '../../assessments/interfaces/course-certification.repository.interface';

export const FEEDBACK_REPOSITORY = Symbol('FEEDBACK_REPOSITORY');

export const PUBLIC_FEEDBACK_PUBLICATIONS = [
  'ANONYMOUS',
  'IDENTIFIED',
] as const;
export const FEEDBACK_VISIBILITIES = ['HIDDEN', 'VISIBLE'] as const;

export type PublicFeedbackPublication =
  (typeof PUBLIC_FEEDBACK_PUBLICATIONS)[number];
export type FeedbackPublication = 'PRIVATE' | PublicFeedbackPublication;
export type FeedbackVisibility = (typeof FEEDBACK_VISIBILITIES)[number];

export interface CourseFeedbackInput {
  rating: number;
  comment?: string;
  publication?: PublicFeedbackPublication;
}

export interface FeedbackPageWindow {
  offset: number;
  limit: number;
}

export interface CourseRating {
  averageRating: number | null;
  ratingCount: number;
}

export interface CourseRatingSummary extends CourseRating {
  courseId: string;
}

interface FeedbackRecord {
  rating: number;
  comment: string | null;
  submittedAt: Date;
}

export interface PublicFeedbackRecord extends FeedbackRecord {
  publication: PublicFeedbackPublication;
  reviewerDisplayName: string | null;
}

export interface AdminFeedbackRecord extends FeedbackRecord {
  learnerId: string;
  publication: FeedbackPublication;
  isHidden: boolean;
}

export interface FeedbackPage<T> {
  entries: T[];
  total: number;
}

export interface PublicCourseFeedback
  extends CourseRating, FeedbackPage<PublicFeedbackRecord> {}

export interface IFeedbackRepository {
  saveFeedback(
    scope: CertificationScope,
    feedback: CourseFeedbackInput,
  ): Promise<boolean>;
  findPublicFeedback(
    slug: string,
    page: FeedbackPageWindow,
  ): Promise<PublicCourseFeedback | null>;
  findPublicRatings(courseIds: string[]): Promise<CourseRatingSummary[]>;
  findAdminFeedback(
    courseId: string,
    page: FeedbackPageWindow,
  ): Promise<FeedbackPage<AdminFeedbackRecord> | null>;
  setVisibility(scope: CertificationScope, isHidden: boolean): Promise<boolean>;
}
