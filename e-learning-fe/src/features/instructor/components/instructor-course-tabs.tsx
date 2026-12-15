"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

const courseTabs = [
  { id: "curriculum", label: "Curriculum", path: "curriculum" },
  { id: "skills", label: "Skills", path: "skills" },
  { id: "settings", label: "Settings", path: "edit" },
  { id: "assessments", label: "Assessments", path: "assessments" },
  { id: "preview", label: "Preview", path: "preview" },
] as const;

export type InstructorCourseTab = (typeof courseTabs)[number]["id"];

export function InstructorCourseTabs({
  courseId,
  currentTab,
}: {
  courseId: string;
  currentTab: InstructorCourseTab;
}) {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = track.current;
    const active = rail?.querySelector('[aria-current="page"]');
    if (!rail || !active) return;

    const bounds = rail.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    rail.scrollLeft +=
      Math.min(0, tab.left - bounds.left) ||
      Math.max(0, tab.right - bounds.right);
  }, [currentTab]);

  return (
    <div className="min-w-0">
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        href="/instructor/courses"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        My Courses
      </Link>
      <nav aria-label="Course Builder" className="min-w-0">
        <div className="flex gap-5 overflow-x-auto sm:gap-8" ref={track}>
          {courseTabs.map(({ id, label, path }) => (
            <Link
              aria-current={currentTab === id ? "page" : undefined}
              className="relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm font-semibold text-muted-foreground transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-primary after:transition-transform hover:text-foreground hover:after:scale-x-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-primary aria-[current=page]:after:scale-x-100 motion-reduce:after:transition-none"
              href={`/instructor/courses/${courseId}/${path}`}
              key={id}
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
