import type { Metadata } from "next";
import { Suspense } from "react";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import { adminNavLinks } from "@/features/admin/utils/admin-nav";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import {
  PaymentHistoryContent,
  PaymentHistoryLoading,
} from "@/features/payments/components/payment-history-content";

export const metadata: Metadata = {
  title: "Payments | E-Learning System",
  description: "View payment transactions across the platform.",
};

export default function AdminPaymentsPage() {
  return (
    <main className="min-h-screen bg-surface-pearl text-foreground">
      <PublicNavbar brandLabel="E-Learning System" links={adminNavLinks} />
      <RoleProtectedRoute allowedRoles={["ADMIN"]} fallbackHref="/">
        <section className="mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
          <div className="mb-6 rounded-lg border border-border bg-card p-6 shadow-sm">
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
              Payments
            </h1>
            <p className="mt-3 text-muted-foreground">
              View payment transactions across the platform.
            </p>
          </div>
          <Suspense fallback={<PaymentHistoryLoading />}>
            <PaymentHistoryContent scope="admin" />
          </Suspense>
        </section>
      </RoleProtectedRoute>
    </main>
  );
}
