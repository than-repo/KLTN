"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { getPublicCoursesByIds } from "@/features/courses/api/course-api";
import styles from "@/features/courses/components/catalog.module.css";
import type { PublicCourse } from "@/features/courses/types/course";
import { WishlistCourseCard } from "@/features/wishlist/components/wishlist-course-card";
import { WishlistEmptyState } from "./wishlist-empty-state";
import { useWishlist } from "@/features/wishlist/hooks/use-wishlist";

export function WishlistPageContent() {
  const { status } = useAuth();
  const { items, loading, error } = useWishlist();
  const [courseResult, setCourseResult] = useState<{
    ids: string;
    courses: PublicCourse[];
  } | null>(null);
  const [courseFailure, setCourseFailure] = useState<{
    ids: string;
    message: string;
  } | null>(null);

  const isGuest = status === "guest";
  const courseIds = useMemo(
    () => items.map((item) => item.courseId).join(","),
    [items],
  );

  useEffect(() => {
    if (status !== "authenticated" || !courseIds) {
      return;
    }

    let active = true;
    const ids = courseIds.split(",");
    const requests: Promise<PublicCourse[]>[] = [];
    for (let index = 0; index < ids.length; index += 50) {
      requests.push(getPublicCoursesByIds(ids.slice(index, index + 50)));
    }

    Promise.all(requests)
      .then((results) => {
        if (active) {
          setCourseResult({ ids: courseIds, courses: results.flat() });
        }
      })
      .catch((courseError: unknown) => {
        if (active) {
          setCourseFailure({
            ids: courseIds,
            message:
              courseError instanceof Error
                ? courseError.message
                : "Unable to load wishlist course details.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [courseIds, status]);

  const courses = courseResult?.ids === courseIds ? courseResult.courses : [];
  const coursesError =
    courseFailure?.ids === courseIds ? courseFailure.message : null;
  const coursesLoading =
    Boolean(courseIds) &&
    courseResult?.ids !== courseIds &&
    courseFailure?.ids !== courseIds;
  const coursesById = new Map(courses.map((course) => [course.id, course]));
  const availableItems = items.flatMap((item) => {
    const course = coursesById.get(item.courseId);
    return course ? [{ item, course }] : [];
  });

  const isLoading = status === "loading" || loading || coursesLoading;

  return (
    <section aria-labelledby="wishlist-courses">
      <div className={`wrap learning-wrap ${styles.resultsLayout}`}>
        <div className={styles.resultsHeading}>
          <h2 className={styles.resultsTitle} id="wishlist-courses">
            Saved courses
          </h2>
          {status === "authenticated" &&
            !isLoading &&
            !error &&
            !coursesError && (
              <span role="status">
                {availableItems.length}{" "}
                {availableItems.length === 1 ? "course" : "courses"}
              </span>
            )}
        </div>

        {isGuest ? (
          <div className="rounded-xl border border-border bg-card px-5 py-10 text-center">
            <h3 className="text-xl font-semibold">
              Sign in to view your wishlist
            </h3>
            <Link
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/auth"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <>
            {error ? (
              <p
                className="rounded-xl border border-danger bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {error}
              </p>
            ) : null}
            {coursesError ? (
              <p
                className="rounded-xl border border-danger bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {coursesError}
              </p>
            ) : null}
            {isLoading ? (
              <p className="py-6 text-muted-foreground" role="status">
                {status === "loading"
                  ? "Checking your session…"
                  : "Loading your wishlist…"}
              </p>
            ) : items.length === 0 ? (
              <WishlistEmptyState />
            ) : availableItems.length > 0 ? (
              <div className="min-w-0 border-t border-border">
                {availableItems.map(({ item, course }) => (
                  <WishlistCourseCard
                    key={course.id}
                    course={course}
                    wishlistItem={item}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-border bg-card p-5 text-muted-foreground">
                The saved courses are no longer available for public viewing.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
