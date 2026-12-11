"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Layers3, Plus } from "lucide-react";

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

            <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:gap-6">
              <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-6">
                <h2 className="flex items-center gap-3 text-xl font-semibold">
                  <BookOpen
                    aria-hidden="true"
                    className="size-5 text-primary"
                  />{" "}
                  My Courses
                </h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  Edit your courses and track their review status.
                </p>
                <div className="mt-auto pt-1">
                  <ButtonLink
                    className="gap-2 text-sm font-semibold hover:bg-muted"
                    href="/instructor/courses"
                    variant="secondary"
                  >
                    Manage courses <ArrowRight aria-hidden="true" size={16} />
                  </ButtonLink>
                </div>
              </article>

              <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-6">
                <h2 className="flex items-center gap-3 text-xl font-semibold">
                  <Layers3 aria-hidden="true" className="size-5 text-primary" />{" "}
                  Course Builder
                </h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  Create sections, lessons and assessments for your draft
                  courses, then preview everything before submitting for review.
                </p>
                <div className="mt-auto pt-1">
                  <ButtonLink
                    className="gap-2 text-sm font-semibold hover:bg-muted"
                    href="/instructor/courses"
                    variant="secondary"
                  >
                    Open course builder{" "}
                    <ArrowRight aria-hidden="true" size={16} />
                  </ButtonLink>
                </div>
              </article>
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
