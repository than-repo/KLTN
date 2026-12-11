"use client";

import Link from "next/link";

import { CourseImage } from "@/features/courses/components/course-image";
import {
  formatCourseLevel,
  formatCourseDuration,
  formatCoursePrice,
} from "@/features/courses/utils/course-data";
import { useWishlist } from "@/features/wishlist/hooks/use-wishlist";
import type { PublicCourse } from "@/features/courses/types/course";
import type { WishlistItem } from "@/features/wishlist/types/wishlist";

type WishlistCourseCardProps = {
  course: PublicCourse;
  wishlistItem?: WishlistItem;
};

export function WishlistCourseCard({
  course,
  wishlistItem,
}: WishlistCourseCardProps) {
  const { loading, removeFromWishlist } = useWishlist();

  async function handleRemove() {
    await removeFromWishlist(course.id);
  }

  const courseHref = `/courses/${course.slug}`;

  return (
    <article className="card grid min-w-0 gap-4 border-b border-border py-4 sm:grid-cols-[minmax(9rem,23%)_minmax(0,1fr)] sm:items-start sm:gap-6">
      <div className="overflow-hidden rounded-lg">
        <CourseImage course={course} uploadedOnly />
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(7rem,16%)_auto] lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">
            {course.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-base leading-snug text-muted-foreground [overflow-wrap:anywhere]">
            {course.shortDescription}
          </p>
          <ul
            aria-label="Course details"
            className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground"
          >
            <li>{formatCourseLevel(course.level)}</li>
            <li>{formatCourseDuration(course.durationInMinutes)}</li>
            {course.certificateEnabled ? <li>Certificate</li> : null}
            {wishlistItem ? (
              <li>
                Saved{" "}
                <time dateTime={wishlistItem.createdAt}>
                  {new Date(wishlistItem.createdAt).toLocaleDateString("en", {
                    month: "short",
                    day: "numeric",
                  })}
                </time>
              </li>
            ) : null}
          </ul>
        </div>

        <p className="text-base font-semibold tabular-nums">
          {formatCoursePrice(course.price)}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={courseHref}
          >
            View course
          </Link>
          <button
            aria-label={`Remove ${course.title} from wishlist`}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60"
            disabled={loading}
            onClick={handleRemove}
            type="button"
          >
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}
