"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  Clock,
  FileEdit,
  Globe,
  Eye,
  Tag,
} from "lucide-react";
import { Badge, IconBadge } from "@/components/ui/badge";
import {
  DataTable,
  TablePanel,
  TableEmpty,
  RequestState,
} from "@/components/ui/data-table";
import {
  field,
  TableToolbar,
  TableSearch,
} from "@/components/ui/table-toolbar";
import { TablePagination } from "@/components/ui/table-pagination";
import { displayDate } from "@/features/directory/directory-controls";
import {
  type Option,
  type Page,
  useDirectory,
  useDirectoryFilters,
} from "@/features/directory/use-directory";
import { formatEnumLabel } from "@/lib/format-enum-label";
import { IconActionButton } from "@/components/ui/row-actions";
import { AdminModal } from "./admin-modal";

type Course = {
  id: string;
  title: string;
  instructors: string | null;
  categories: string | null;
  categoryNames?: string[];
  status: string;
  price: number | null;
  students: number;
  createdAt: string;
  active: boolean;
};
type Details = {
  course: Course;
  slug: string;
  shortDescription: string;
  description: string | null;
  level: string;
  language: string | null;
  durationInMinutes: number | null;
  publishedAt: string | null;
  lastDecision: string | null;
  reviewedAt: string | null;
};
const statuses = [
  "DRAFT",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "PUBLISHED",
  "ARCHIVED",
];
const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
function price(value: number | null) {
  return value === null
    ? "Not set"
    : value === 0
      ? "Free"
      : currency.format(value);
}

function CourseStatusIcon({ status }: { status: string }) {
  const label = formatEnumLabel(status);
  const config =
    status === "PUBLISHED"
      ? { Icon: Globe, variant: "success" as const }
      : status === "IN_REVIEW"
        ? { Icon: Clock, variant: "warning" as const }
        : status === "CHANGES_REQUESTED"
          ? { Icon: AlertTriangle, variant: "warning" as const }
          : status === "ARCHIVED"
            ? { Icon: Archive, variant: "neutral" as const }
            : { Icon: FileEdit, variant: "neutral" as const };
  const { Icon, variant } = config;

  return (
    <IconBadge
      icon={<Icon className="size-4" />}
      label={label}
      variant={variant}
    />
  );
}

export function AdminCourses({ initialId }: { initialId?: string }) {
  const [selected, setSelected] = useState(initialId);
  const { filters, update, params } = useDirectoryFilters();
  params.set("sort", filters.sort);
  params.set("direction", filters.direction);
  if (filters.categoryId) params.set("categoryId", filters.categoryId);
  const categories = useDirectory<Option[]>("admin/courses/categories");
  const list = useDirectory<Page<Course>>(
    "admin/courses?" + params,
    filters.search ? 250 : 0,
  );
  const page = list.data;
  return (
    <TablePanel label="Course catalog">
      <TableToolbar className="@md:grid-cols-2 @4xl:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <TableSearch
          placeholder="Course or instructor"
          value={filters.search}
          onChange={(search) => update({ search })}
        />
        <select
          className={field}
          aria-label="Course status"
          value={filters.status}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {formatEnumLabel(status)}
            </option>
          ))}
        </select>
        <select
          className={field}
          aria-label="Category"
          value={filters.categoryId}
          onChange={(e) => update({ categoryId: e.target.value })}
        >
          <option value="">All categories</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select
          className={field}
          aria-label="Sort courses"
          value={filters.sort + ":" + filters.direction}
          onChange={(e) => {
            const [sort, direction] = e.target.value.split(":");
            update({ sort, direction });
          }}
        >
          <option value="CREATED:DESC">Newest first</option>
          <option value="CREATED:ASC">Oldest first</option>
          <option value="STUDENTS:DESC">Most students</option>
          <option value="STUDENTS:ASC">Fewest students</option>
          <option value="PRICE:DESC">Highest price</option>
          <option value="PRICE:ASC">Lowest price</option>
        </select>
      </TableToolbar>
      {categories.failed && <RequestState {...categories} />}
      {!page ? (
        <RequestState {...list} />
      ) : (
        <>
          {!page.items.length ? (
            <TableEmpty>No courses match your filters.</TableEmpty>
          ) : (
            <CourseTable courses={page.items} onView={setSelected} />
          )}
          <TablePagination
            page={page.page + 1}
            totalPages={Math.ceil(page.total / page.size)}
            summary={page.total + (page.total === 1 ? " course" : " courses")}
            onPageChange={(next) => update({ page: next - 1 })}
          />
        </>
      )}
      {selected && (
        <AdminModal
          open
          title="Course details"
          onClose={() => setSelected(undefined)}
        >
          <CourseDetails id={selected} />
        </AdminModal>
      )}
    </TablePanel>
  );
}

function CategoryTag({ course }: { course: Course }) {
  const [first, ...rest] = course.categoryNames ?? [course.categories];
  if (!first)
    return <span className="text-xs text-muted-foreground">Uncategorized</span>;

  return (
    <span
      className="inline-flex max-w-full items-center gap-1 align-middle"
      title={course.categories ?? undefined}
    >
      <Badge className="min-w-0 gap-1 text-xs font-medium" variant="action">
        <Tag aria-hidden className="size-3 shrink-0" />
        <span className="truncate">{first}</span>
      </Badge>
      {rest.length > 0 && (
        <span className="shrink-0 text-xs font-semibold text-muted-foreground">
          +{rest.length}
        </span>
      )}
    </span>
  );
}

function CourseTable({
  courses,
  onView,
}: {
  courses: Course[];
  onView: (id: string) => void;
}) {
  return (
    <DataTable
      caption="Courses and instructors"
      header={
        <>
          <th scope="col" className="px-3 @md:px-4">
            Course / Instructor
          </th>
          <th scope="col" className="hidden w-[23%] pr-3 @2xl:table-cell">
            Category
          </th>
          <th scope="col" className="hidden w-16 text-right @lg:table-cell">
            Students
          </th>
          <th
            scope="col"
            className="hidden w-32 pr-3 text-right @lg:table-cell"
          >
            Price
          </th>
          <th scope="col" className="w-14 text-center @md:w-20">
            Status
          </th>
          <th scope="col" className="w-14 text-center @md:w-20">
            Action
          </th>
        </>
      }
    >
      {courses.map((course) => (
        <tr key={course.id}>
          <th
            scope="row"
            className="min-w-0 px-3 py-3 text-left font-normal wrap-anywhere @md:px-4"
          >
            <button
              type="button"
              className="text-left font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-ring"
              onClick={() => onView(course.id)}
            >
              {course.title}
            </button>
            <span className="mt-1 block text-xs text-muted-foreground">
              {course.instructors || "No instructor"}
            </span>
            <span className="mt-1.5 block @2xl:hidden">
              <CategoryTag course={course} />
            </span>
            <span className="mt-1.5 flex flex-wrap gap-x-2 text-xs tabular-nums @lg:hidden">
              <span>
                {course.students}{" "}
                {course.students === 1 ? "student" : "students"}
              </span>
              <span className="font-semibold">{price(course.price)}</span>
            </span>
          </th>
          <td className="hidden pr-3 @2xl:table-cell">
            <CategoryTag course={course} />
          </td>
          <td className="hidden text-right tabular-nums @lg:table-cell">
            {course.students}
          </td>
          <td className="hidden pr-3 text-right font-semibold tabular-nums @lg:table-cell">
            {course.price === 0 ? (
              <Badge variant="success">Free</Badge>
            ) : (
              price(course.price)
            )}
          </td>
          <td className="text-center">
            <CourseStatusIcon status={course.status} />
          </td>
          <td className="text-center">
            <IconActionButton
              label="View course"
              className="[&>span:last-child]:right-0 [&>span:last-child]:left-auto [&>span:last-child]:translate-x-0"
              icon={<Eye aria-hidden className="size-4" />}
              onClick={() => onView(course.id)}
            />
          </td>
        </tr>
      ))}
    </DataTable>
  );
}

function CourseDetails({ id }: { id: string }) {
  const result = useDirectory<Details>(
    "admin/courses/" + encodeURIComponent(id),
  );
  if (!result.data) return <RequestState {...result} />;
  const { course, ...details } = result.data;
  const facts = [
    ["Instructor", course.instructors],
    ["Category", course.categories],
    ["Status", formatEnumLabel(course.status)],
    ["Visibility", course.active ? "Enabled" : "Disabled"],
    ["Students", course.students],
    ["Price", price(course.price)],
    ["Level", formatEnumLabel(details.level)],
    ["Language", details.language],
    ["Created", displayDate(course.createdAt)],
    ["Published", displayDate(details.publishedAt)],
    [
      "Last decision",
      details.lastDecision && formatEnumLabel(details.lastDecision),
    ],
    ["Reviewed", displayDate(details.reviewedAt)],
    [
      "Duration",
      details.durationInMinutes !== null
        ? details.durationInMinutes + " min"
        : null,
    ],
    ["Slug", details.slug],
  ];
  return (
    <div className="grid gap-4 wrap-anywhere">
      <h3 className="text-xl font-semibold">{course.title}</h3>
      <p className="text-sm text-muted-foreground">
        {details.shortDescription}
      </p>
      <dl className="grid grid-cols-2 gap-4 border-y border-border py-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-sm font-medium">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      {details.description && (
        <p className="whitespace-pre-wrap text-sm leading-6">
          {details.description}
        </p>
      )}
    </div>
  );
}
