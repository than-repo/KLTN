"use client";

import Link from "next/link";
import { ArrowUpRight, LibraryBig } from "lucide-react";
import { useRef } from "react";
import type { CategoryTreeNode } from "@/features/courses/types/course";
import type { CourseRating } from "@/features/courses/types/course-feedback";
import { CategorySection } from "./category-section";
import { CourseCarousel } from "./course-carousel";
import type { CourseBatch } from "../home-courses";
import styles from "../home-page.module.css";

type Props = {
  categories: CategoryTreeNode[] | null;
  latest: CourseBatch | null;
  sale: CourseBatch | null;
  ratings: ReadonlyMap<string, CourseRating>;
};

export function FeaturedCoursesSection({
  categories,
  latest,
  sale,
  ratings,
}: Props) {
  const seen = useRef(
    new Set([...(sale?.data ?? []), ...(latest?.data ?? [])].map((c) => c.id)),
  );
  // Either feed can finish first when a promotion changes while browsing.
  function reserve(id: string) {
    if (seen.current.has(id)) return false;
    seen.current.add(id);
    return true;
  }

  return (
    <>
      {sale?.data.length ? (
        <CourseCarousel
          feed="sale"
          initial={sale}
          ratings={ratings}
          seen={seen}
          reserve={reserve}
        />
      ) : null}
      <CourseCarousel
        feed="latest"
        initial={latest}
        ratings={ratings}
        seen={seen}
        reserve={reserve}
        catalogLink={
          <Link className={styles.textLink} href="/courses">
            View all courses <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        }
        topics={
          <CategorySection
            categories={categories ?? []}
            isUnavailable={!categories}
          />
        }
        empty={
          <div className={styles.courseState}>
            <LibraryBig aria-hidden="true" size={30} strokeWidth={1.5} />
            <h3>
              {!latest
                ? "Courses are temporarily unavailable"
                : sale?.data.length
                  ? "All current courses are on sale"
                  : "No published courses yet"}
            </h3>
            <p>
              {!latest
                ? "Open the catalog to try loading courses again."
                : sale?.data.length
                  ? "Browse the offers above or view the full catalog."
                  : "New courses will appear here when they’re published."}
            </p>
          </div>
        }
      />
    </>
  );
}
