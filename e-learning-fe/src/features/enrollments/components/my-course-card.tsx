import Link from "next/link";

import { formatEnumLabel } from "@/lib/format-enum-label";
import { CourseImage } from "@/features/courses/components/course-image";
import { formatCourseLevel } from "@/features/courses/utils/course-data";

import type { Enrollment } from "../types/enrollment";

type MyCourseCardProps = {
  enrollment: Enrollment;
};

export function MyCourseCard({ enrollment }: MyCourseCardProps) {
  const course = enrollment.course;

  if (!course) {
    return null;
  }

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-primary/30 focus-within:border-primary/50">
      <CourseImage course={course} />

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {formatEnumLabel(enrollment.status)}
          </span>
          {enrollment.payment ? (
            <span className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground">
              {formatEnumLabel(enrollment.payment.status)}
            </span>
          ) : null}
        </div>

        <h2 className="mt-3 line-clamp-2 text-lg font-semibold leading-6 [overflow-wrap:anywhere] sm:min-h-12">
          {course.title}
        </h2>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere] sm:min-h-12">
          {course.shortDescription}
        </p>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-semibold tabular-nums">
              {Math.round(enrollment.progressPercentage)}%
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-md bg-muted">
            <div
              className="h-full rounded-md bg-primary"
              style={{
                width: `${Math.min(Math.max(enrollment.progressPercentage, 0), 100)}%`,
              }}
            />
          </div>
        </div>

        <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
          <CardRow
            label="Enrolled"
            value={formatDate(enrollment.enrolledAt ?? enrollment.createdAt)}
          />
          <CardRow label="Level" value={formatCourseLevel(course.level)} />
        </dl>

        <div className="mt-auto pt-4">
          <Link
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-primary bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary-focus"
            href={`/courses/${course.slug}/learn`}
          >
            Continue learning
          </Link>
        </div>
      </div>
    </article>
  );
}

function CardRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt>{label}</dt>
      <dd className="text-right text-foreground">{value}</dd>
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
