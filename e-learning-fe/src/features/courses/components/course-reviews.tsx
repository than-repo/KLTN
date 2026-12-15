import Link from "next/link";
import { Suspense } from "react";
import { getPublicCourseFeedback } from "../api/course-feedback-api";
import type {
  CourseFeedbackPage,
  CourseReview,
} from "../types/course-feedback";
import styles from "./course-detail.module.css";
import { CourseRatingLabel } from "./course-rating-label";

type SearchParams = Record<string, string | string[] | undefined>;
type CourseReviewsProps = { courseSlug: string; searchParams: SearchParams };

const REVIEWS_PER_PAGE = 10;
const MAX_REVIEW_PAGE = Math.floor(Number.MAX_SAFE_INTEGER / 50) + 1;
const reviewDateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const pageLinkClass =
  "inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold text-primary hover:border-primary focus-visible:outline-2 focus-visible:outline-ring";

export function CourseReviews(props: CourseReviewsProps) {
  const value = props.searchParams.reviewPage;
  const requestedPage = Number(Array.isArray(value) ? value[0] : value);
  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0 &&
    requestedPage <= MAX_REVIEW_PAGE
      ? requestedPage
      : 1;

  return (
    <section aria-labelledby="course-reviews" className={styles.reviews}>
      <div className="wrap learning-wrap grid gap-5">
        <h2 className="text-2xl font-semibold sm:text-3xl" id="course-reviews">
          Learner reviews
        </h2>
        <Suspense key={page} fallback={<p role="status">Loading reviews…</p>}>
          <ReviewPage {...props} page={page} />
        </Suspense>
      </div>
    </section>
  );
}

async function ReviewPage({
  courseSlug,
  searchParams,
  page,
}: CourseReviewsProps & { page: number }) {
  let feedback: CourseFeedbackPage;
  try {
    feedback = await getPublicCourseFeedback(
      courseSlug,
      page,
      REVIEWS_PER_PAGE,
    );
  } catch {
    return (
      <p className="text-muted-foreground">
        Reviews are temporarily unavailable.
      </p>
    );
  }

  const { data, meta } = feedback;
  const hrefForPage = (target: number) =>
    reviewHref(courseSlug, searchParams, target);
  return (
    <>
      <div>
        <CourseRatingLabel
          averageRating={feedback.averageRating}
          ratingCount={feedback.ratingCount}
        />
      </div>
      {data.length > 0 ? (
        <ul
          className="max-w-3xl divide-y divide-border rounded-lg border border-border bg-card"
          role="list"
        >
          {data.map((review, index) => (
            <li className="p-4 sm:p-5" key={`${review.submittedAt}:${index}`}>
              <Review review={review} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {meta.total === 0
            ? "No public reviews yet."
            : "No reviews on this page."}
        </p>
      )}
      {meta.totalPages > 0 && page > meta.totalPages ? (
        <Link
          className={`${pageLinkClass} justify-self-start`}
          href={hrefForPage(meta.totalPages)}
          prefetch={false}
        >
          Go to the last review page
        </Link>
      ) : meta.totalPages > 1 ? (
        <nav
          aria-label="Review pages"
          className="flex flex-wrap items-center gap-3"
        >
          {meta.hasPreviousPage && (
            <Link
              className={pageLinkClass}
              href={hrefForPage(page - 1)}
              prefetch={false}
              rel="prev"
            >
              Previous
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            Page {page} of {meta.totalPages}
          </span>
          {meta.hasNextPage && (
            <Link
              className={pageLinkClass}
              href={hrefForPage(page + 1)}
              prefetch={false}
              rel="next"
            >
              Next
            </Link>
          )}
        </nav>
      ) : null}
    </>
  );
}

function Review({ review }: { review: CourseReview }) {
  const name =
    (review.publication === "IDENTIFIED" && review.reviewer?.displayName) ||
    "Anonymous learner";
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="font-semibold [overflow-wrap:anywhere]">{name}</p>
        <time
          className="text-sm text-muted-foreground"
          dateTime={review.submittedAt}
        >
          {reviewDateFormat.format(new Date(review.submittedAt))}
        </time>
        <p className="text-sm text-muted-foreground">
          {review.rating} out of 5
        </p>
      </div>
      {review.comment && (
        <p className="text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">
          {review.comment}
        </p>
      )}
    </div>
  );
}

function reviewHref(
  courseSlug: string,
  searchParams: SearchParams,
  page: number,
) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(searchParams)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) query.append(name, item);
    }
  }
  if (page > 1) query.set("reviewPage", String(page));
  else query.delete("reviewPage");

  const search = query.toString();
  return `/courses/${encodeURIComponent(courseSlug)}${search ? `?${search}` : ""}#course-reviews`;
}
