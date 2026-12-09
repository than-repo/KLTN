"use client";

import { useState } from "react";

import { MAX_COURSE_SEARCH_LENGTH } from "../utils/course-data";
import { COURSE_CATALOG_CONTROLS_FORM_ID } from "./course-filters";

type CourseSearchProps = {
  initialValue?: string | null;
};

const MIN_SEARCH_LENGTH = 3;

export function CourseSearch({ initialValue = "" }: CourseSearchProps) {
  const [search, setSearch] = useState(initialValue ?? "");
  const trimmedSearch = search.trim();
  const hasShortSearch =
    trimmedSearch.length > 0 && trimmedSearch.length < MIN_SEARCH_LENGTH;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
      <label className="sr-only" htmlFor="course-search">
        Search courses
      </label>
      <input
        aria-describedby="course-search-help"
        className="course-search-input min-h-11 w-full rounded-md border border-border bg-background px-3 text-base outline-none transition focus:border-ink-muted"
        form={COURSE_CATALOG_CONTROLS_FORM_ID}
        id="course-search"
        maxLength={MAX_COURSE_SEARCH_LENGTH}
        minLength={MIN_SEARCH_LENGTH}
        name="search"
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search courses"
        type="search"
        value={search}
      />
      <button
        className="min-h-11 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-focus"
        form={COURSE_CATALOG_CONTROLS_FORM_ID}
        type="submit"
      >
        Search
      </button>
      <p
        className={
          hasShortSearch
            ? "col-span-full text-sm text-danger"
            : "sr-only text-sm text-muted-foreground lg:not-sr-only lg:col-span-full"
        }
        id="course-search-help"
      >
        {hasShortSearch
          ? `Enter at least ${MIN_SEARCH_LENGTH} characters to search.`
          : "Search courses by title, topic, or description."}
      </p>
    </div>
  );
}
