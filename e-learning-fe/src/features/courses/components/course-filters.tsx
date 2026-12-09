"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";

import type { PublicCourseQuery } from "../types/course";
import type { CourseCategoryGroup } from "../utils/course-data";
import { formatCourseLevel, getCourseFilterError } from "../utils/course-data";
import { LanguageSearchDropdown } from "./LanguageSearchDropdown";

type CourseFiltersProps = {
  categoryGroups: CourseCategoryGroup[];
  query: PublicCourseQuery;
};

export const COURSE_CATALOG_CONTROLS_FORM_ID = "course-catalog-controls";

const inputClasses =
  "mt-2 min-h-10 w-full rounded-md border border-border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-focus/20";

const levels = ["BEGINNER", "INTERMEDIATE", "ADVANCE", "ALL_LEVELS"] as const;

const sortOptions = [
  { label: "Newest", sortDirection: "desc", sortField: "publishedAt" },
  { label: "Title A-Z", sortDirection: "asc", sortField: "title" },
  { label: "Price low to high", sortDirection: "asc", sortField: "price" },
  { label: "Price high to low", sortDirection: "desc", sortField: "price" },
] as const;

export function CourseFilters({ categoryGroups, query }: CourseFiltersProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isExpanded, setIsExpanded] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const filterFieldsId = useId();
  const filterTrigger = useRef<HTMLButtonElement>(null);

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

    if (event.currentTarget.contains(document.activeElement)) {
      filterTrigger.current?.focus({ preventScroll: true });
    }
    setIsExpanded(false);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <form
      className="rounded-lg border border-border bg-card shadow-sm lg:p-4"
      id={COURSE_CATALOG_CONTROLS_FORM_ID}
      onChange={() => setFilterError(null)}
      onSubmit={handleSubmit}
    >
      <button
        aria-controls={filterFieldsId}
        aria-expanded={isExpanded}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-4 py-2 text-left text-sm font-semibold lg:hidden"
        onClick={() => setIsExpanded((expanded) => !expanded)}
        ref={filterTrigger}
        type="button"
      >
        Filters
        <ChevronDown
          aria-hidden="true"
          className={isExpanded ? "size-4 rotate-180" : "size-4"}
        />
      </button>
      {filterError ? (
        <p className="px-4 py-2 text-sm text-danger lg:px-0" role="alert">
          {filterError}
        </p>
      ) : null}
      <div
        className={`${isExpanded ? "grid" : "hidden"} gap-4 border-t border-border p-4 text-foreground lg:grid lg:border-0 lg:p-0`}
        id={filterFieldsId}
      >
        <label className="text-sm font-semibold" htmlFor="categoryId">
          Category
          <select
            className={inputClasses}
            defaultValue={query.categoryId ?? ""}
            id="categoryId"
            key={query.categoryId ?? ""}
            name="categoryId"
          >
            <option value="">All categories</option>
            {categoryGroups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((category) => (
                  <option key={category.id} value={category.id}>
                    {"--".repeat(category.depth)} {category.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label className="text-sm font-semibold" htmlFor="level">
          Level
          <select
            className={inputClasses}
            defaultValue={query.level ?? ""}
            id="level"
            key={query.level ?? ""}
            name="level"
          >
            <option value="">Any level</option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {formatCourseLevel(level)}
              </option>
            ))}
          </select>
        </label>

        <CoursePriceFilters
          key={JSON.stringify([query.minPrice, query.maxPrice])}
          minPrice={query.minPrice}
          maxPrice={query.maxPrice}
        />

        <LanguageSearchDropdown
          key={query.language ?? ""}
          defaultValue={query.language ?? ""}
          inputClasses={inputClasses}
        />

        <label className="text-sm font-semibold" htmlFor="certificateEnabled">
          Certificate
          <select
            className={inputClasses}
            defaultValue={
              query.certificateEnabled === undefined ||
              query.certificateEnabled === null
                ? ""
                : String(query.certificateEnabled)
            }
            id="certificateEnabled"
            key={String(query.certificateEnabled ?? "")}
            name="certificateEnabled"
          >
            <option value="">Any</option>
            <option value="true">Certificate included</option>
            <option value="false">No certificate</option>
          </select>
        </label>

        <label className="text-sm font-semibold" htmlFor="sort">
          Sort
          <select
            className={inputClasses}
            defaultValue={
              query.sortField && query.sortDirection
                ? `${query.sortField}:${query.sortDirection}`
                : "publishedAt:desc"
            }
            id="sort"
            key={`${query.sortField}:${query.sortDirection}`}
            name="sort"
          >
            {sortOptions.map((option) => (
              <option
                key={option.label}
                value={`${option.sortField}:${option.sortDirection}`}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-end gap-3 lg:order-first lg:justify-between">
          <h2 className="hidden text-lg font-semibold lg:block">Filters</h2>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus lg:min-h-9"
            type="submit"
          >
            Apply filters
          </button>
        </div>
      </div>
    </form>
  );
}

function CoursePriceFilters({
  minPrice,
  maxPrice,
}: Pick<PublicCourseQuery, "minPrice" | "maxPrice">) {
  const [minPriceInput, setMinPrice] = useState(() =>
    formatPriceInput(minPrice),
  );
  const [maxPriceInput, setMaxPrice] = useState(() =>
    formatPriceInput(maxPrice),
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
      <label className="text-sm font-semibold" htmlFor="minPrice">
        Min price
        <input
          className={inputClasses}
          id="minPrice"
          inputMode="numeric"
          name="minPrice"
          type="text"
          value={minPriceInput}
          onChange={(event) => {
            setMinPrice(formatPriceInput(event.target.value));
          }}
        />
      </label>

      <label className="text-sm font-semibold" htmlFor="maxPrice">
        Max price
        <input
          className={inputClasses}
          id="maxPrice"
          inputMode="numeric"
          name="maxPrice"
          type="text"
          value={maxPriceInput}
          onChange={(event) => {
            setMaxPrice(formatPriceInput(event.target.value));
          }}
        />
      </label>
    </div>
  );
}

function formatPriceInput(
  value: FormDataEntryValue | string | number | null | undefined,
) {
  const digits = String(value ?? "").replace(/\D/g, "");

  if (!digits) return "";

  return new Intl.NumberFormat("vi-VN").format(Number(digits));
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
