import { formatEnumLabel } from "@/lib/format-enum-label";
import type {
  CategoryTreeNode,
  CourseLevel,
  CourseSortField,
  PublicCourseQuery,
  SortDirection,
} from "../types/course";

const courseLevelLabels: Record<CourseLevel, string> = {
  ADVANCE: "Advanced",
  ALL_LEVELS: "All Levels",
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
};

const courseLevels = ["BEGINNER", "INTERMEDIATE", "ADVANCE", "ALL_LEVELS"];
const courseSortFields = [
  "title",
  "price",
  "level",
  "status",
  "createdAt",
  "updatedAt",
  "publishedAt",
];
const sortDirections = ["asc", "desc"];

export type CourseCategoryOption = {
  depth: number;
  id: string;
  name: string;
};

export type CourseCategoryGroup = {
  label: string;
  options: CourseCategoryOption[];
};

export const MAX_COURSE_SEARCH_LENGTH = 100;

export function getCourseFilterError({
  search,
  minPrice,
  maxPrice,
}: PublicCourseQuery) {
  if (search && search.trim().length > MAX_COURSE_SEARCH_LENGTH) {
    return "Search must be at most 100 characters.";
  }

  if (minPrice != null && maxPrice != null && minPrice > maxPrice) {
    return "Minimum price cannot be higher than maximum price.";
  }

  return null;
}

export function buildPublicCourseQueryString(query?: PublicCourseQuery) {
  if (!query) {
    return "";
  }

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }

    if (value instanceof Date) {
      params.set(key, value.toISOString());
      continue;
    }

    if (typeof value === "string" && value.trim() === "") {
      continue;
    }

    params.set(key, String(value));
  }

  const queryString = params.toString();

  return queryString ? `?${queryString}` : "";
}

export function parsePublicCourseQuery(
  searchParams: Record<string, string | string[] | undefined>,
): PublicCourseQuery {
  return {
    categoryId: getStringParam(searchParams.categoryId),
    certificateEnabled: getBooleanParam(searchParams.certificateEnabled),
    language: getStringParam(searchParams.language),
    level: getCourseLevelParam(searchParams.level),
    limit: getNumberParam(searchParams.limit) ?? 12,
    maxPrice: getNumberParam(searchParams.maxPrice),
    minPrice: getNumberParam(searchParams.minPrice),
    page: getNumberParam(searchParams.page) ?? 1,
    publishedFrom: getStringParam(searchParams.publishedFrom),
    publishedTo: getStringParam(searchParams.publishedTo),
    search: getStringParam(searchParams.search),
    sortDirection: getSortDirectionParam(searchParams.sortDirection),
    sortField: getSortFieldParam(searchParams.sortField),
  };
}

export function buildCourseHref(
  pathname: string,
  currentQuery: PublicCourseQuery,
  nextQuery: PublicCourseQuery,
) {
  const queryString = buildPublicCourseQueryString({
    ...currentQuery,
    ...nextQuery,
  });

  return `${pathname}${queryString}`;
}

export function flattenCategoryTree(
  categories: CategoryTreeNode[],
  depth = 0,
): CourseCategoryOption[] {
  return categories.flatMap((category) => [
    {
      depth,
      id: category.id,
      name: category.name,
    },
    ...flattenCategoryTree(category.children, depth + 1),
  ]);
}

export function buildSelectableCategoryGroups(
  categories: CategoryTreeNode[],
): CourseCategoryGroup[] {
  return categories.map((category) => ({
    label: category.name,
    options: flattenCategoryTree([category]),
  }));
}

export function flattenCategoryGroups(
  groups: CourseCategoryGroup[],
): CourseCategoryOption[] {
  return groups.flatMap((group) => group.options);
}

export const DEFAULT_COURSE_THUMBNAIL = "/images/course-default.webp";

export function canUseNextImage(source: string) {
  if (source.startsWith("/")) {
    return !source.includes("?");
  }

  try {
    const url = new URL(source);

    return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

export function formatCourseLevel(level?: string | null) {
  const normalized = level?.trim().toUpperCase().replace(/[ -]+/g, "_");
  if (normalized && Object.hasOwn(courseLevelLabels, normalized)) {
    return courseLevelLabels[normalized as CourseLevel];
  }
  return formatEnumLabel(normalized);
}

const englishLanguageNames = new Intl.DisplayNames(["en"], {
  type: "language",
  fallback: "none",
});

export function formatCourseLanguage(language?: string | null) {
  const value = language?.trim().replace(/_/g, "-");
  if (!value) return "Not specified";

  if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value)) {
    try {
      const name = englishLanguageNames.of(value.toLowerCase());
      if (name) return name;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }

  return formatEnumLabel(value.replace(/-/g, "_").replace(/\s+/g, "_"));
}

export function formatCourseDuration(durationInMinutes?: number | null) {
  if (durationInMinutes === undefined || durationInMinutes === null) {
    return "Self-paced";
  }

  if (durationInMinutes <= 0) {
    return "Self-paced";
  }

  if (durationInMinutes < 60) {
    return `${durationInMinutes} min`;
  }

  const hours = Math.floor(durationInMinutes / 60);
  const minutes = durationInMinutes % 60;

  if (minutes === 0) {
    return `${hours} hr`;
  }

  return `${hours} hr ${minutes} min`;
}

export function formatCoursePrice(price?: number | null) {
  if (price === undefined || price === null || price <= 0) {
    return "Free";
  }

  return `${new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(price)} VNĐ`;
}

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getStringParam(value: string | string[] | undefined) {
  const firstValue = getFirstValue(value)?.trim();

  return firstValue ? firstValue : undefined;
}

function getNumberParam(value: string | string[] | undefined) {
  const firstValue = getStringParam(value);

  if (!firstValue) {
    return undefined;
  }

  const numberValue = Number(firstValue);

  return Number.isFinite(numberValue) ? numberValue : undefined;
}

function getBooleanParam(value: string | string[] | undefined) {
  const firstValue = getStringParam(value);

  if (firstValue === "true") {
    return true;
  }

  if (firstValue === "false") {
    return false;
  }

  return undefined;
}

function getCourseLevelParam(value: string | string[] | undefined) {
  const firstValue = getStringParam(value);

  return courseLevels.includes(firstValue ?? "")
    ? (firstValue as CourseLevel)
    : undefined;
}

function getSortFieldParam(value: string | string[] | undefined) {
  const firstValue = getStringParam(value);

  return courseSortFields.includes(firstValue ?? "")
    ? (firstValue as CourseSortField)
    : undefined;
}

function getSortDirectionParam(value: string | string[] | undefined) {
  const firstValue = getStringParam(value);

  return sortDirections.includes(firstValue ?? "")
    ? (firstValue as SortDirection)
    : undefined;
}
