"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { CourseCard } from "@/features/courses/components/course-card";
import { getPublicCourseRatings } from "@/features/courses/api/course-feedback-api";
import type { CourseRating } from "@/features/courses/types/course-feedback";
import {
  loadCourseBatch,
  type CourseBatch,
  type CourseFeed,
} from "../home-courses";
import styles from "../home-page.module.css";

const breakpoints = ["(min-width: 640px)", "(min-width: 1024px)"];
function subscribe(listener: () => void) {
  const queries = breakpoints.map((q) => window.matchMedia(q));
  queries.forEach((q) => q.addEventListener("change", listener));
  return () =>
    queries.forEach((q) => q.removeEventListener("change", listener));
}
function pageSize() {
  return 1 + breakpoints.filter((q) => window.matchMedia(q).matches).length;
}

type Props = {
  feed: CourseFeed;
  initial: CourseBatch | null;
  ratings: ReadonlyMap<string, CourseRating>;
  seen: RefObject<Set<string>>;
  reserve: (id: string) => boolean;
  catalogLink?: ReactNode;
  topics?: ReactNode;
  empty?: ReactNode;
};

export function CourseCarousel({
  feed,
  initial,
  ratings,
  seen,
  reserve,
  catalogLink,
  topics,
  empty,
}: Props) {
  const sale = feed === "sale";
  const title = sale ? "Courses on Sale" : "Latest courses";
  const id = sale ? "courses-on-sale" : "featured-courses";
  const size = useSyncExternalStore(subscribe, pageSize, () => 3);
  const [courses, setCourses] = useState(initial?.data ?? []);
  const [scores, setScores] = useState(ratings);
  const [next, setNext] = useState(initial?.next ?? null);
  const [index, setIndex] = useState(0);
  const [backwards, setBackwards] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const start = Math.floor(index / size) * size;
  const end = Math.min(start + size, courses.length);
  const hasNext = end < courses.length || next !== null;
  const navigable = courses.length > size || next !== null;
  const current = courses.slice(start, end);

  async function move(delta: -1 | 1) {
    if (loading || (delta === -1 ? !start : !hasNext)) return;
    setError(false);
    if (delta === 1 && end === courses.length && next !== null) {
      setLoading(true);
      try {
        const batch = await loadCourseBatch(feed, next, [...seen.current]);
        const moreRatings = await getPublicCourseRatings(
          batch.data.map((c) => c.id),
        );
        const added = batch.data.filter((c) => reserve(c.id));
        setNext(batch.next);
        if (!added.length) return;
        setScores((previous) => new Map([...previous, ...moreRatings]));
        setCourses((previous) => [...previous, ...added]);
      } catch {
        setError(true);
        return;
      } finally {
        setLoading(false);
      }
    }
    setBackwards(delta === -1);
    setIndex(start + delta * size);
  }

  return (
    <section
      id={id}
      aria-labelledby={id + "-title"}
      aria-roledescription="carousel"
      className={sale ? styles.featured + " " + styles.onSale : styles.featured}
      data-has-courses={courses.length > 0}
    >
      <div className={`wrap ${styles.wrap}`}>
        <div className={styles.sectionHead}>
          <h2 id={id + "-title"}>{title}</h2>
          <div className={styles.carouselActions}>
            {catalogLink}
            {navigable && (
              <div className={styles.controls}>
                <button
                  aria-label={`Previous ${title}`}
                  aria-controls={id + "-cards"}
                  disabled={!start || loading}
                  onClick={() => void move(-1)}
                  type="button"
                >
                  <ArrowLeft size={19} aria-hidden="true" />
                </button>
                <button
                  aria-label={`Next ${title}`}
                  aria-controls={id + "-cards"}
                  disabled={!hasNext || loading}
                  onClick={() => void move(1)}
                  type="button"
                >
                  {loading ? (
                    <LoaderCircle
                      size={19}
                      aria-hidden="true"
                      className="motion-safe:animate-spin"
                    />
                  ) : (
                    <ArrowRight size={19} aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
        {topics}
        {current.length ? (
          <>
            <div
              id={id + "-cards"}
              aria-busy={loading}
              onTouchStart={(e) => {
                const t = e.touches[0];
                touch.current =
                  e.touches.length === 1
                    ? { x: t.clientX, y: t.clientY }
                    : null;
              }}
              onTouchCancel={() => {
                touch.current = null;
              }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const dx = e.changedTouches[0].clientX - touch.current.x;
                const dy = e.changedTouches[0].clientY - touch.current.y;
                touch.current = null;
                if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6)
                  void move(dx < 0 ? 1 : -1);
              }}
            >
              <div
                key={start}
                className={styles.courseGrid}
                data-motion={backwards ? "back" : "forward"}
              >
                {current.map((course) => (
                  <CourseCard
                    compact
                    course={course}
                    key={course.id}
                    rating={scores.get(course.id)}
                    thumbnailPolicy="uploaded"
                  />
                ))}
              </div>
            </div>
            <div
              className={navigable ? styles.position : "sr-only"}
              role="status"
            >
              {error ? (
                <button type="button" onClick={() => void move(1)}>
                  Couldn’t load courses. Try again
                </button>
              ) : loading ? (
                "Loading courses…"
              ) : (
                <>
                  <span aria-hidden="true" className={styles.progress}>
                    {Array.from(
                      { length: Math.min(7, Math.ceil(courses.length / size)) },
                      (_, i) => (
                        <i
                          key={i}
                          data-active={i === Math.min(6, start / size)}
                        />
                      ),
                    )}
                  </span>
                  <span>
                    {start + 1}
                    {start + 1 !== end && `–${end}`}
                    {next === null
                      ? ` of ${courses.length}`
                      : " · More available"}
                  </span>
                </>
              )}
            </div>
          </>
        ) : (
          empty
        )}
      </div>
    </section>
  );
}
