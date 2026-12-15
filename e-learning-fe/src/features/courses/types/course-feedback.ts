import type { PaginationMeta } from "./course";

export type FeedbackPublication = "ANONYMOUS" | "IDENTIFIED";

export type CourseRating = {
  averageRating: number | null;
  ratingCount: number;
};

export type CourseRatingSummary = CourseRating & { courseId: string };

export type CourseReview = {
  comment: string | null;
  publication: FeedbackPublication;
  rating: number;
  reviewer: { displayName: string } | null;
  submittedAt: string;
};

export type CourseFeedbackPage = CourseRating & {
  data: CourseReview[];
  meta: PaginationMeta;
};
