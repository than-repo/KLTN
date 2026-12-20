"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown } from "lucide-react";
import { IconBadge } from "@/components/ui/badge";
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

type Student = {
  id: string;
  userId: string;
  profileAvailable: boolean;
  fullName: string;
  avatarUrl: string | null;
  enrolledAt: string | null;
  status: "ACTIVE" | "COMPLETED";
};
type Summary = { total: number; active: number; completed: number };

export function InstructorStudents({ initialId }: { initialId?: string }) {
  const options = useDirectory<Option[]>("instructor/courses/published");
  const [selected, select] = useState(initialId);
  if (!options.data) return <RequestState {...options} />;
  if (!options.data.length)
    return (
      <p className="rounded-xl border border-border bg-card p-8 text-center">
        Publish a course to see its students here.
      </p>
    );
  const courseId = selected ?? options.data[0].id;
  const current = options.data.find((item) => item.id === courseId);
  const available = Boolean(current);
  return (
    <section className="grid min-w-0 gap-5">
      <label className="grid min-w-0 gap-2 text-sm font-semibold sm:max-w-lg">
        Published course
        <span className="relative flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 font-normal focus-within:outline-2 focus-within:outline-ring">
          <span aria-hidden className="min-w-0 wrap-anywhere">
            {current?.name || "Select a published course"}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0" />
          <select
            aria-label="Published course"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            value={available ? courseId : ""}
            onChange={(event) => select(event.target.value)}
          >
            {!available && (
              <option value="" disabled>
                Select a published course
              </option>
            )}
            {options.data.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </span>
      </label>
      {available ? (
        <Roster key={courseId} courseId={courseId} />
      ) : (
        <p role="status">This course is no longer available.</p>
      )}
    </section>
  );
}

function Roster({ courseId }: { courseId: string }) {
  const path =
    "instructor/courses/" + encodeURIComponent(courseId) + "/students";
  const { filters, update, params } = useDirectoryFilters();
  const summary = useDirectory<Summary>(path + "/summary");
  const list = useDirectory<Page<Student>>(
    path + "?" + params,
    filters.search ? 250 : 0,
  );
  const page = list.data;

  return (
    <>
      {summary.data ? (
        <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card">
          {(["total", "active", "completed"] as const).map((key) => (
            <div key={key} className="p-3 sm:p-5">
              <dt className="text-xs font-medium text-muted-foreground capitalize sm:text-sm">
                {key === "total" ? "Students" : key}
              </dt>
              <dd
                className={
                  "mt-1 text-2xl font-semibold tabular-nums sm:text-3xl " +
                  (key === "completed" ? "text-success" : "")
                }
              >
                {summary.data?.[key]}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <RequestState {...summary} />
      )}
      <TablePanel label="Course students">
        <TableToolbar className="@lg:grid-cols-[minmax(0,22rem)_12rem] @lg:justify-between">
          <TableSearch
            placeholder="Search students by name"
            value={filters.search}
            onChange={(search) => update({ search })}
          />
          <select
            className={field}
            aria-label="Enrollment status"
            value={filters.status}
            onChange={(e) => update({ status: e.target.value })}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </TableToolbar>
        {!page ? (
          <RequestState {...list} />
        ) : (
          <>
            {!page.items.length ? (
              <TableEmpty>
                {filters.status || filters.search
                  ? "No students match your filters."
                  : "No students have enrolled yet."}
              </TableEmpty>
            ) : (
              <DataTable
                caption="Enrolled students"
                header={
                  <>
                    <th scope="col" className="px-3 @md:px-4">
                      Student
                    </th>
                    <th scope="col" className="hidden w-1/4 @md:table-cell">
                      Enrolled
                    </th>
                    <th scope="col" className="w-16 text-center @md:w-24">
                      Status
                    </th>
                  </>
                }
              >
                {page.items.map((student) => (
                  <tr key={student.id}>
                    <th scope="row" className="p-3 @md:px-4 font-medium">
                      <div className="flex items-center gap-3">
                        {student.avatarUrl ? (
                          <Image
                            unoptimized
                            src={student.avatarUrl}
                            width={36}
                            height={36}
                            alt=""
                            className="size-9 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"
                          >
                            {student.fullName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="wrap-anywhere">
                          {student.userId && student.profileAvailable ? (
                            <Link
                              className="font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              href={`/users/${encodeURIComponent(student.userId)}`}
                              prefetch={false}
                            >
                              {student.fullName}
                            </Link>
                          ) : (
                            student.fullName
                          )}
                          <span className="block text-xs font-normal text-muted-foreground @md:hidden">
                            {displayDate(student.enrolledAt)}
                          </span>
                        </div>
                      </div>
                    </th>
                    <td className="hidden text-muted-foreground @md:table-cell">
                      {displayDate(student.enrolledAt)}
                    </td>
                    <td className="text-center">
                      <IconBadge
                        className="[&>span:last-child]:right-0 [&>span:last-child]:left-auto [&>span:last-child]:translate-x-0"
                        icon={
                          student.status === "COMPLETED" ? (
                            <CheckCircle2 className="size-4" />
                          ) : (
                            <BookOpen className="size-4" />
                          )
                        }
                        label={formatEnumLabel(student.status)}
                        variant={
                          student.status === "COMPLETED" ? "success" : "action"
                        }
                      />
                    </td>
                  </tr>
                ))}
              </DataTable>
            )}
            <TablePagination
              summary={
                page.total + (page.total === 1 ? " student" : " students")
              }
              page={page.page + 1}
              totalPages={Math.ceil(page.total / page.size)}
              onPageChange={(next) => update({ page: next - 1 })}
            />
          </>
        )}
      </TablePanel>
    </>
  );
}
