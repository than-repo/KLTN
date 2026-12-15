import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { WishlistToggleButton } from "@/features/wishlist/components/wishlist-toggle-button";
import type { PublicCourse } from "../types/course";
import type { CourseRating } from "../types/course-feedback";
import { formatCourseDuration, formatCourseLevel } from "../utils/course-data";
import { CourseImage } from "./course-image";
import { CoursePrice } from "./course-price";
import { CourseRatingLabel } from "./course-rating-label";
import { InstructorLinks } from "./instructor-links";
import styles from "./catalog.module.css";

type CourseCardProps = {
  course: PublicCourse;
  compact?: boolean;
  headingLevel?: 2 | 3;
  layout?: "card" | "row";
  rating?: CourseRating;
  thumbnailPolicy?: "catalog" | "uploaded";
};

export function CourseCard({
  course,
  compact,
  headingLevel = compact ? 3 : 2,
  layout = "card",
  rating,
  thumbnailPolicy = "catalog",
}: CourseCardProps) {
  const uploadedOnly = thumbnailPolicy === "uploaded";
  const isRow = layout === "row";
  const Title = headingLevel === 3 ? "h3" : "h2";
  const visibleCategories = course.categories?.slice(0, 2) ?? [];
  const remainingCategoryCount =
    (course.categories?.length ?? 0) - visibleCategories.length;
  const instructors = course.instructors ?? [];

  const summary = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{formatCourseLevel(course.level)}</Badge>
        {course.certificateEnabled ? (
          <Badge variant="action">Certificate</Badge>
        ) : null}
      </div>

      <Title className="mt-3 text-lg font-semibold leading-6 [overflow-wrap:anywhere] sm:min-h-12">
        <Link
          className="line-clamp-2 transition-colors hover:text-primary focus-visible:text-primary focus-visible:underline"
          href={`/courses/${course.slug}`}
          title={course.title}
        >
          {course.title}
        </Link>
      </Title>

      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere] sm:min-h-12">
        {course.shortDescription}
      </p>

      <div className="course-card__topics mt-3 flex min-w-0 items-center gap-2 empty:hidden sm:min-h-6 sm:empty:flex">
        {visibleCategories.map((category) => (
          <span
            className="min-w-0 truncate rounded-md bg-muted px-2 py-1 text-xs text-ink-muted"
            key={category.id}
            title={category.name}
          >
            {category.name}
          </span>
        ))}
        {remainingCategoryCount > 0 ? (
          <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-ink-muted">
            +{remainingCategoryCount}
          </span>
        ) : null}
      </div>
    </>
  );
  return (
    <article
      className={
        isRow
          ? styles.courseRow
          : `${uploadedOnly ? "card " : ""}flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-primary/30 focus-within:border-primary/50`
      }
    >
      <div className="relative">
        <CourseImage
          compact={compact}
          course={course}
          uploadedOnly={uploadedOnly}
        />
        <WishlistToggleButton
          course={course}
          size="md"
          className="absolute right-3 top-3 z-10"
        />
      </div>

      <div
        className={`course-card__body ${isRow ? styles.rowBody : "flex flex-1 flex-col p-4 sm:p-5"}`}
      >
        {isRow ? <div className={styles.rowSummary}>{summary}</div> : summary}
        <div className="course-card__facts mt-4 grid gap-2 border-t border-border pt-4 text-sm leading-5 text-muted-foreground">
          {rating && (
            <div className="flex items-center justify-between gap-3">
              <span>Rating</span>
              <CourseRatingLabel {...rating} />
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <span>Duration</span>
            <span className="text-foreground tabular-nums">
              {formatCourseDuration(course.durationInMinutes)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Price</span>
            <CoursePrice
              price={course.price}
              offer={course.offer}
              className="justify-end font-semibold text-foreground"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>{instructors.length > 1 ? "Instructors" : "Instructor"}</span>
            <InstructorLinks
              className="min-w-0 text-right text-foreground"
              compact
              instructors={instructors}
            />
          </div>
        </div>

        <div className="mt-auto pt-4">
          <Link
            className="course-card__details inline-flex min-h-11 w-full items-center justify-center rounded-md border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus"
            href={`/courses/${course.slug}`}
          >
            View course details
          </Link>
        </div>
      </div>
    </article>
  );
}
