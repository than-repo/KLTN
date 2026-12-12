import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminPageHeading } from "@/features/admin/components/admin-page-heading";
import {
  PaymentHistoryContent,
  PaymentHistoryLoading,
} from "@/features/payments/components/payment-history-content";

export const metadata: Metadata = {
  title: "Payments | E-Learning System",
  description: "Search and filter transactions across learner accounts.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function AdminPaymentsPage() {
  return (
    <>
      <AdminPageHeading
        title="Payments"
        description="Search and filter transactions across learner accounts."
      />
      <Suspense fallback={<PaymentHistoryLoading />}>
        <PaymentHistoryContent scope="admin" />
      </Suspense>
    </>
  );
}
