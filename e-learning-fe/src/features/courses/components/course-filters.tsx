"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import type { PublicCourseQuery } from "../types/course";
import type { CourseCategoryGroup } from "../utils/course-data";
import { getCourseFilterError } from "../utils/course-data";
import { CourseFilterFields } from "./course-filter-fields";
import styles from "./course-filters.module.css";

type CourseFiltersProps = {
  categoryGroups: CourseCategoryGroup[];
  children?: ReactNode;
  query: PublicCourseQuery;
};

export const COURSE_CATALOG_CONTROLS_FORM_ID = "course-catalog-controls";

export function CourseFilters({
  categoryGroups,
  children,
  query,
}: CourseFiltersProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isExpanded, setIsExpanded] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const filterFieldsId = useId();
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const filterPanel = useRef<HTMLDivElement>(null);
  const activeCount = [
    query.categoryId,
    query.level,
    query.language,
    query.certificateEnabled,
    query.minPrice,
    query.maxPrice,
  ].filter((value) => value != null && value !== "").length;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams(searchParams.toString());
    const sortValue = String(formData.get("sort") ?? "");
    const [sortField, sortDirection] = sortValue.split(":");
    const search = String(formData.get("search") ?? "").trim();
    const minPrice = unformatPriceInput(formData.get("minPrice"));
    const maxPrice = unformatPriceInput(formData.get("maxPrice"));
    const error = getCourseFilterError({
      search,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    });
    if (error) {
      setFilterError(error);
      setIsExpanded(true);
      return;
    }

    setFilterError(null);
    setParam(params, "search", search);
    setParam(params, "categoryId", formData.get("categoryId"));
    setParam(params, "level", formData.get("level"));
    setParam(params, "minPrice", minPrice);
    setParam(params, "maxPrice", maxPrice);
    setParam(params, "language", formData.get("language"));
    setParam(params, "certificateEnabled", formData.get("certificateEnabled"));
    setParam(params, "sortField", sortField);
    setParam(params, "sortDirection", sortDirection);
    params.set("page", "1");

    if (filterPanel.current?.contains(document.activeElement)) {
      filterTrigger.current?.focus({ preventScroll: true });
    }
    setIsExpanded(false);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <form
      aria-label="Course filters"
      id={COURSE_CATALOG_CONTROLS_FORM_ID}
      onSubmit={handleSubmit}
    >
      <div className={styles.toolbar}>
        {children}
        <button
          aria-controls={filterFieldsId}
          aria-expanded={isExpanded}
          className={styles.toggle}
          onClick={() => setIsExpanded((expanded) => !expanded)}
          ref={filterTrigger}
          type="button"
        >
          <SlidersHorizontal aria-hidden="true" size={17} />
          Filters
          {activeCount > 0 && (
            <span className={styles.count}>
              <span aria-hidden="true">{activeCount}</span>
              <span className="sr-only">{activeCount} active</span>
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={styles.toggleChevron}
            size={15}
          />
        </button>
      </div>
      <div
        className={styles.panel}
        hidden={!isExpanded}
        id={filterFieldsId}
        onChange={() => setFilterError(null)}
        ref={filterPanel}
      >
        <CourseFilterFields categoryGroups={categoryGroups} query={query} />
        <div className={styles.actions}>
          {filterError && (
            <p className={styles.error} role="alert">
              {filterError}
            </p>
          )}
          <button className={styles.apply} type="submit">
            Apply filters
          </button>
        </div>
      </div>
    </form>
  );
}

function unformatPriceInput(value: FormDataEntryValue | string | null) {
  return String(value ?? "").replace(/\D/g, "");
}

function setParam(
  params: URLSearchParams,
  name: string,
  value: FormDataEntryValue | string | null,
) {
  const stringValue = String(value ?? "").trim();

  if (stringValue) {
    params.set(name, stringValue);
    return;
  }

  params.delete(name);
}
