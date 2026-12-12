"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Settings, FileText, Eye, ArrowLeft } from "lucide-react";

export type InstructorCourseTab =
  | "curriculum"
  | "skills"
  | "settings"
  | "assessments"
  | "preview";

interface InstructorCourseTabsProps {
  courseId: string;
  currentTab: InstructorCourseTab;
  skillsCount?: number;
  assessmentsCount?: number;
}

const tabConfig: Record<
  InstructorCourseTab,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    href: (courseId: string) => string;
    showBadge?: boolean;
  }
> = {
  curriculum: {
    label: "Curriculum",
    icon: BookOpen,
    href: (courseId) => `/instructor/courses/${courseId}/curriculum`,
  },
  skills: {
    label: "Skills",
    icon: FileText,
    href: (courseId) => `/instructor/courses/${courseId}/skills`,
    showBadge: true,
  },
  settings: {
    label: "Settings",
    icon: Settings,
    href: (courseId) => `/instructor/courses/${courseId}/edit`,
  },
  assessments: {
    label: "Assessments",
    icon: FileText,
    href: (courseId) => `/instructor/courses/${courseId}/assessments`,
    showBadge: true,
  },
  preview: {
    label: "Preview",
    icon: Eye,
    href: (courseId) => `/instructor/courses/${courseId}/preview`,
  },
};

const defaultTabOrder: InstructorCourseTab[] = [
  "curriculum",
  "skills",
  "settings",
  "assessments",
  "preview",
];

export function InstructorCourseTabs({
  courseId,
  currentTab,
  skillsCount = 0,
  assessmentsCount = 0,
}: InstructorCourseTabsProps) {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = track.current;
    const active = rail?.querySelector('[aria-current="page"]');
    if (!rail || !active) return;

    const bounds = rail.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    rail.scrollLeft +=
      Math.min(0, tab.left - bounds.left - 4) ||
      Math.max(0, tab.right - bounds.right + 4);
  }, [currentTab]);

  return (
    <nav aria-label="Course management tabs" className="w-full min-w-0">
      <div
        ref={track}
        className="flex items-center gap-2 overflow-x-auto rounded-xl border border-border bg-surface-pearl p-1"
      >
        {defaultTabOrder.map((tabKey) => {
          const config = tabConfig[tabKey];
          const isActive = currentTab === tabKey;
          const href = config.href(courseId);
          const Icon = config.icon;
          const count = tabKey === "skills" ? skillsCount : assessmentsCount;

          return (
            <Link
              key={tabKey}
              href={href}
              className={[
                "relative inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-colors duration-200",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-ink-muted hover:text-foreground hover:bg-white/50",
              ].join(" ")}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className="size-4 flex-shrink-0" aria-hidden="true" />
              {config.label}
              {config.showBadge && (
                <Badge
                  aria-hidden={count <= 0 || undefined}
                  className={`h-5 w-8 shrink-0 justify-center px-0 text-xs tabular-nums ${count <= 0 ? "invisible" : ""}`}
                  variant={isActive ? "neutral" : "action"}
                >
                  {count}
                </Badge>
              )}
            </Link>
          );
        })}
        <Link
          href="/instructor/courses"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-ink-muted whitespace-nowrap hover:text-foreground hover:bg-white/50 transition-colors duration-200 ml-auto border border-border bg-card"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          My Courses
        </Link>
      </div>
    </nav>
  );
}
