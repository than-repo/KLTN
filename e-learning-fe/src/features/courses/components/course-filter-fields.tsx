"use client";

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

import type { PublicCourseQuery } from "../types/course";
import {
  formatCourseLevel,
  type CourseCategoryGroup,
} from "../utils/course-data";
import { LanguageSearchDropdown } from "./LanguageSearchDropdown";
import styles from "./course-filters.module.css";

const levels = ["BEGINNER", "INTERMEDIATE", "ADVANCE", "ALL_LEVELS"] as const;

const sortOptions = [
  { label: "Newest", value: "publishedAt:desc" },
  { label: "Title A-Z", value: "title:asc" },
  { label: "Price low to high", value: "price:asc" },
  { label: "Price high to low", value: "price:desc" },
] as const;

export function CourseFilterFields({
  categoryGroups,
  query,
}: {
  categoryGroups: CourseCategoryGroup[];
  query: PublicCourseQuery;
}) {
  const sortValue =
    query.sortField && query.sortDirection
      ? `${query.sortField}:${query.sortDirection}`
      : "publishedAt:desc";
  const priceKey = JSON.stringify([query.minPrice, query.maxPrice]);

  return (
    <div className={styles.groups}>
      <fieldset className={styles.group}>
        <legend>Course details</legend>
        <div className={styles.fieldGrid}>
          <FilterSelect
            id="categoryId"
            label="Category"
            defaultValue={query.categoryId ?? ""}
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
          </FilterSelect>
          <FilterSelect
            id="level"
            label="Level"
            defaultValue={query.level ?? ""}
          >
            <option value="">Any level</option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {formatCourseLevel(level)}
              </option>
            ))}
          </FilterSelect>
          <LanguageSearchDropdown
            key={query.language ?? ""}
            defaultValue={query.language ?? ""}
            inputClasses={styles.input}
          />
          <FilterSelect
            id="certificateEnabled"
            label="Certificate"
            defaultValue={String(query.certificateEnabled ?? "")}
          >
            <option value="">Any status</option>
            <option value="true">Included</option>
            <option value="false">Not included</option>
          </FilterSelect>
        </div>
      </fieldset>
      <fieldset className={styles.group}>
        <legend>Price and sorting</legend>
        <div className={styles.fieldGrid}>
          <PriceInput
            key={`min-${priceKey}`}
            defaultValue={query.minPrice}
            id="minPrice"
            label="Min price"
          />
          <PriceInput
            key={`max-${priceKey}`}
            defaultValue={query.maxPrice}
            id="maxPrice"
            label="Max price"
          />
          <div className={styles.sort}>
            <FilterSelect id="sort" label="Sort by" defaultValue={sortValue}>
              {sortOptions.map(({ label, value }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>
      </fieldset>
    </div>
  );
}

function FilterSelect({
  children,
  defaultValue,
  id,
  label,
}: {
  children: ReactNode;
  defaultValue: string;
  id: string;
  label: string;
}) {
  return (
    <label className={styles.field} htmlFor={id}>
      <span>{label}</span>
      <span className={styles.control}>
        <select
          className={styles.input}
          defaultValue={defaultValue}
          id={id}
          key={defaultValue}
          name={id}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className={styles.indicator}
          size={15}
        />
      </span>
    </label>
  );
}

function PriceInput({
  defaultValue,
  id,
  label,
}: {
  defaultValue: number | null | undefined;
  id: string;
  label: string;
}) {
  const [value, setValue] = useState(() => formatPriceInput(defaultValue));

  return (
    <label className={styles.field} htmlFor={id}>
      <span>
        {label}
        <span className="sr-only"> in VND</span>
      </span>
      <span className={styles.control}>
        <input
          className={styles.input}
          id={id}
          inputMode="numeric"
          name={id}
          onChange={(event) => setValue(formatPriceInput(event.target.value))}
          placeholder="Any"
          type="text"
          value={value}
        />
        <span aria-hidden="true" className={styles.indicator}>
          ₫
        </span>
      </span>
    </label>
  );
}

function formatPriceInput(value: string | number | null | undefined) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? new Intl.NumberFormat("vi-VN").format(Number(digits)) : "";
}
