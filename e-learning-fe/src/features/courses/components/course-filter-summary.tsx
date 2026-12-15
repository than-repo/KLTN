import { X } from "lucide-react";
import Link from "next/link";

import type { PublicCourseQuery } from "../types/course";
import type { CourseCategoryOption } from "../utils/course-data";
import {
  buildCourseHref,
  formatCourseLanguage,
  formatCourseLevel,
} from "../utils/course-data";
import styles from "./course-filters.module.css";

type CourseFilterSummaryProps = {
  categories: CourseCategoryOption[];
  query: PublicCourseQuery;
};

export function CourseFilterSummary({
  categories,
  query,
}: CourseFilterSummaryProps) {
  const filters = getActiveFilters(query, categories);

  if (filters.length === 0) {
    return null;
  }

  return (
    <div
      className={styles.activeFilters}
      role="group"
      aria-label="Applied filters"
    >
      {filters.map((filter) => (
        <Link
          aria-label={`Remove filter ${filter.label}`}
          className={styles.chip}
          href={buildCourseHref("/courses", query, {
            [filter.key]: null,
            page: 1,
          })}
          key={filter.key}
        >
          <span>{filter.label}</span>
          <X aria-hidden="true" size={14} />
        </Link>
      ))}
      <Link className={styles.clear} href="/courses">
        Clear all
      </Link>
    </div>
  );
}

function getActiveFilters(
  query: PublicCourseQuery,
  categories: CourseCategoryOption[],
) {
  const filters: Array<{ key: keyof PublicCourseQuery; label: string }> = [];
  const categoryName = categories.find(
    (category) => category.id === query.categoryId,
  )?.name;

  if (query.search) {
    filters.push({ key: "search", label: `Search: ${query.search}` });
  }

  if (query.categoryId && categoryName) {
    filters.push({ key: "categoryId", label: `Category: ${categoryName}` });
  }

  if (query.level) {
    filters.push({
      key: "level",
      label: `Level: ${formatCourseLevel(query.level)}`,
    });
  }

  if (query.minPrice !== undefined && query.minPrice !== null) {
    filters.push({ key: "minPrice", label: `Min: ${query.minPrice}` });
  }

  if (query.maxPrice !== undefined && query.maxPrice !== null) {
    filters.push({ key: "maxPrice", label: `Max: ${query.maxPrice}` });
  }

  if (query.language) {
    filters.push({
      key: "language",
      label: `Language: ${formatCourseLanguage(query.language)}`,
    });
  }

  if (
    query.certificateEnabled !== undefined &&
    query.certificateEnabled !== null
  ) {
    filters.push({
      key: "certificateEnabled",
      label: query.certificateEnabled ? "Certificate" : "No certificate",
    });
  }

  return filters;
}
