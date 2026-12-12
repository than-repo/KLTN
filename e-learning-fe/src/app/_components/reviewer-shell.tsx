import { Suspense, type ReactNode } from "react";

import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import { ReviewerSidebar } from "@/features/reviewer/components/reviewer-sidebar";
import { LearningLibraryShell } from "./learning-library-shell";

export function ReviewerShell({
  children,
  page,
  title,
}: {
  children: ReactNode;
  page: string;
  title: string;
}) {
  return (
    <LearningLibraryShell compact links={[]} page={page} showRoleLinks={false}>
      <RoleProtectedRoute allowedRoles={["REVIEWER"]} fallbackHref="/">
        <section aria-labelledby={`${page}-heading`}>
          <div className="wrap learning-wrap grid min-w-0 items-start gap-4 pt-5 pb-7 lg:grid-cols-[clamp(11rem,15vw,13rem)_minmax(0,1fr)] lg:gap-6">
            <Suspense>
              <ReviewerSidebar />
            </Suspense>
            <div className="@container min-w-0">
              <header className="mb-4 border-b border-border pb-4">
                <h1
                  className="text-2xl leading-tight font-semibold tracking-tight sm:text-[2rem]"
                  id={`${page}-heading`}
                >
                  {title}
                </h1>
              </header>
              {children}
            </div>
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
