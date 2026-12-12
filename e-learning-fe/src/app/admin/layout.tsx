import type { ReactNode } from "react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { AdminSidebar } from "@/features/admin/components/admin-sidebar";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <LearningLibraryShell compact links={[]} page="admin">
      <RoleProtectedRoute allowedRoles={["ADMIN"]} fallbackHref="/">
        <section aria-label="Administration">
          <div className="wrap learning-wrap grid min-w-0 items-start gap-4 pt-5 pb-7 lg:grid-cols-[clamp(11rem,15vw,13rem)_minmax(0,1fr)] lg:gap-6">
            <AdminSidebar />
            <div className="@container min-w-0">{children}</div>
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
