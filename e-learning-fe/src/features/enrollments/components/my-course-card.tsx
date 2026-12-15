import Link from "next/link";
import { formatEnumLabel } from "@/lib/format-enum-label";
import { CourseImage } from "@/features/courses/components/course-image";
import { formatCourseLevel } from "@/features/courses/utils/course-data";
import { getDisplayedCourseProgress } from "@/features/learning/utils/course-progress";

import type { Enrollment } from "../types/enrollment";

type MyCourseCardProps = {
  continueError?: string;
  enrollment: Enrollment;
  isOpening: boolean;
  onContinue: (courseId: string, courseSlug: string) => void;
};

const courseAction =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70";

export function MyCourseCard({
  continueError,
  enrollment,
  isOpening,
  onContinue,
}: MyCourseCardProps) {
  const course = enrollment.course;

  if (!course) {
    return null;
  }
  const certificateHref = `/my-courses/certificate/${encodeURIComponent(enrollment.courseId)}`;
  const progress = getDisplayedCourseProgress(enrollment.progressPercentage);

  return (
    <article className="card grid min-w-0 gap-4 border-b border-border py-4 sm:grid-cols-[minmax(9rem,23%)_minmax(0,1fr)] sm:items-start sm:gap-6">
      <div className="overflow-hidden rounded-lg">
        <CourseImage course={course} uploadedOnly />
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(8rem,20%)_auto] lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">
            {course.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-base leading-snug text-muted-foreground [overflow-wrap:anywhere]">
            {course.shortDescription}
          </p>
          <ul
            className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground"
            aria-label="Enrollment details"
          >
            <li className="font-semibold text-primary">
              {formatEnumLabel(enrollment.status)}
            </li>
            <li>{formatCourseLevel(course.level)}</li>
            {enrollment.payment ? (
              <li>{formatEnumLabel(enrollment.payment.status)}</li>
            ) : null}
            <li>
              Enrolled{" "}
              {formatDate(enrollment.enrolledAt ?? enrollment.createdAt)}
            </li>
          </ul>
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-semibold tabular-nums">{progress}%</span>
          </div>
          <progress
            aria-label={`Progress for ${course.title}`}
            className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
            max={100}
            value={progress}
          />
        </div>

        <div className="grid justify-items-start gap-2">
          {enrollment.hasCertificate ? (
            <Link className={courseAction} href={certificateHref}>
              View certificate
            </Link>
          ) : (
            <button
              aria-busy={isOpening}
              className={courseAction}
              disabled={isOpening}
              onClick={() => onContinue(enrollment.courseId, course.slug)}
              type="button"
            >
              {isOpening ? "Opening course…" : "Continue learning"}
            </button>
          )}
          {!enrollment.hasCertificate && course.certificateEnabled ? (
            <Link
              className="text-sm font-semibold text-primary"
              href={certificateHref}
            >
              Check certificate
            </Link>
          ) : null}
          {continueError && (
            <p className="max-w-48 text-sm text-danger" role="status">
              {continueError}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
