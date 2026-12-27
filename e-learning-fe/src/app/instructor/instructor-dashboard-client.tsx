"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  ChevronRight,
  LibraryBig,
  Plus,
  Tags,
  UsersRound,
} from "lucide-react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { DashboardWelcomeHeader } from "@/components/layout/dashboard-welcome-header";
import { ButtonLink } from "@/components/ui/button-link";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { PublicNavLink } from "@/components/layout/public-navbar/nav-link";
import styles from "@/features/courses/components/catalog.module.css";

type InstructorDashboardClientProps = {
  navLinks: PublicNavLink[];
};

const shortcuts = [
  {
    title: "My Courses",
    href: "/instructor/courses",
    icon: LibraryBig,
    description: "Edit drafts and check review status.",
  },
  {
    title: "Students",
    href: "/instructor/students",
    icon: UsersRound,
    description: "See who enrolled in each course.",
  },
  {
    title: "Promotions",
    href: "/instructor/promotions",
    icon: Tags,
    description: "Set up discounts and manage campaigns.",
  },
];

export function InstructorDashboardClient({
  navLinks,
}: InstructorDashboardClientProps) {
  const { user } = useAuth();

  return (
    <LearningLibraryShell
      compact
      links={navLinks}
      page="instructor-dashboard"
      showSearch
      title="Instructor Dashboard"
    >
      <RoleProtectedRoute allowedRoles={["INSTRUCTOR"]} fallbackHref="/">
        <section aria-label="Instructor workspace">
          <div className={`wrap learning-wrap ${styles.resultsLayout}`}>
            <DashboardWelcomeHeader
              compact
              role="INSTRUCTOR"
              subtitle="Manage your courses, students and discounts."
              userName={user?.fullName}
              userRole="INSTRUCTOR"
              actions={
                <ButtonLink
                  className="gap-2 font-semibold hover:bg-primary-focus"
                  href="/instructor/courses/new"
                >
                  <Plus aria-hidden="true" size={16} />
                  Create course
                </ButtonLink>
              }
            />

            <div className="mt-3 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {shortcuts.map(({ title, href, icon: Icon, description }) => (
                  <Link
                    key={href}
                    href={href}
                    className="group flex items-center gap-3 px-4 py-4 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring sm:gap-4 sm:px-6"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-primary transition-colors group-hover:bg-primary group-hover:text-background">
                      <Icon size={21} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-semibold">{title}</h2>
                      <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
                        {description}
                      </p>
                    </div>
                    <ChevronRight
                      aria-hidden="true"
                      size={18}
                      className="shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                    />
                  </Link>
                ))}
              </div>
              <Link
                href="/instructor/guide"
                className="group relative isolate flex flex-col items-start justify-center gap-3 overflow-hidden rounded-2xl bg-[#064b50] p-6 text-white! focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:px-8"
              >
                <BookOpenText
                  aria-hidden="true"
                  className="text-[#a7e8d8]"
                  size={30}
                  strokeWidth={1.6}
                />
                <h2 className="text-2xl font-semibold leading-tight tracking-tight">
                  How to create a course
                </h2>
                <p className="max-w-sm text-sm leading-6 text-[#d5eae6]">
                  Follow five steps to build your first lesson, add a quiz and
                  submit your course for review.
                </p>
                <span className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#064b50] motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-active:scale-95">
                  Open guide <ArrowRight aria-hidden="true" size={16} />
                </span>
              </Link>
            </div>

            <Link
              className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
              href="/"
            >
              Back to home
            </Link>
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
