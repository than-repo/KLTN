import type { Metadata } from "next";
import { Suspense } from "react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import styles from "./my-payments.module.css";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import {
  PaymentHistoryContent,
  PaymentHistoryLoading,
} from "@/features/payments/components/payment-history-content";

export const metadata: Metadata = {
  title: "My Payments | E-Learning System",
  description: "View your course payment history and payment status.",
  other: { "page-type": "software", "site-kind": "software" },
};

const navLinks = [
  { href: "/courses", label: "Courses" },
  { href: "/my-courses", label: "My Courses" },
];

export default function MyPaymentsPage() {
  return (
    <LearningLibraryShell
      compact
      links={navLinks}
      page="my-payments"
      title="My Payments"
    >
      <RoleProtectedRoute allowedRoles={["LEARNER"]} fallbackHref="/courses">
        <section aria-label="Payment history" className={styles.history}>
          <div className="wrap learning-wrap py-5 sm:py-7">
            <Suspense fallback={<PaymentHistoryLoading />}>
              <PaymentHistoryContent scope="me" />
            </Suspense>
          </div>
        </section>
      </RoleProtectedRoute>
    </LearningLibraryShell>
  );
}
