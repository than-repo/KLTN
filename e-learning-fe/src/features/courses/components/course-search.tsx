"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import styles from "./catalog.module.css";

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
    <div className={styles.searchControl}>
      <Search aria-hidden="true" size={20} />
      <div>
        <label htmlFor="course-search">Course search</label>
        <input
          aria-describedby="course-search-help"
          className="min-w-0 w-full bg-transparent text-base"
          form={COURSE_CATALOG_CONTROLS_FORM_ID}
          id="course-search"
          maxLength={MAX_COURSE_SEARCH_LENGTH}
          minLength={MIN_SEARCH_LENGTH}
          name="search"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by keyword"
          type="search"
          value={search}
        />
      </div>
      <button
        className={styles.searchButton}
        form={COURSE_CATALOG_CONTROLS_FORM_ID}
        type="submit"
      >
        Search
      </button>
      <p
        className={
          hasShortSearch
            ? `${styles.searchHelp} text-sm text-danger`
            : "sr-only"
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
