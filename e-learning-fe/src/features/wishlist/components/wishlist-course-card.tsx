"use client";

import Link from "next/link";

import { CourseImage } from "@/features/courses/components/course-image";
import { Badge } from "@/components/ui/badge";
import {
  formatCourseLevel,
  formatCourseDuration,
  formatCoursePrice,
} from "@/features/courses/utils/course-data";
import { useWishlist } from "@/features/wishlist/hooks/use-wishlist";
import { WishlistToggleButton } from "@/features/wishlist/components/wishlist-toggle-button";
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

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-primary/30 focus-within:border-primary/50">
      <div className="relative">
        <CourseImage course={course} />
        <WishlistToggleButton
          course={course}
          size="md"
          className="absolute right-3 top-3 z-10"
        />
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{formatCourseLevel(course.level)}</Badge>
          {course.certificateEnabled ? (
            <Badge variant="action">Certificate</Badge>
          ) : null}
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-6 [overflow-wrap:anywhere] sm:min-h-12">
          <Link
            className="line-clamp-2 transition-colors hover:text-primary focus-visible:text-primary focus-visible:underline"
            href={`/courses/${course.slug}`}
          >
            {course.title}
          </Link>
        </h2>
        {wishlistItem ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Saved{" "}
            <time dateTime={wishlistItem.createdAt}>
              {new Date(wishlistItem.createdAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </time>
          </p>
        ) : null}

        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere] sm:min-h-12">
          {course.shortDescription}
        </p>

        <div className="mt-auto pt-4">
          <div className="grid gap-2 border-t border-border pt-4 text-sm leading-5 text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <span>Duration</span>
              <span className="text-foreground">
                {formatCourseDuration(course.durationInMinutes)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span>Price</span>
              <span className="font-semibold text-foreground">
                {formatCoursePrice(course.price)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleRemove}
            className="mt-4 min-h-11 w-full rounded-md border border-danger bg-danger/5 px-4 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:cursor-wait disabled:opacity-60"
          >
            Remove from wishlist
          </button>
        </div>
      </div>
    </article>
  );
}
