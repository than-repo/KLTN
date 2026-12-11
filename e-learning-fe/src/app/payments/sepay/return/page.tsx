import type { Metadata } from "next";
import { Suspense } from "react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { SepayReturnContent } from "@/features/payments/components/sepay-return-content";

export const metadata: Metadata = {
  title: "SePay Return | E-Learning System",
  description: "Verify SePay payment result and continue learning.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function SepayReturnPage() {
  return (
    <LearningLibraryShell compact page="payment-result">
      <section aria-label="Payment result">
        <div className="wrap learning-wrap py-5 sm:py-7">
          <Suspense fallback={<SepayReturnFallback />}>
            <SepayReturnContent />
          </Suspense>
        </div>
      </section>
    </LearningLibraryShell>
  );
}

function SepayReturnFallback() {
  return (
    <article className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <p className="text-sm font-semibold text-primary">SePay return</p>
      <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        Loading payment result...
      </h1>
      <p className="mt-4 leading-7 text-muted-foreground">
        Preparing payment verification.
      </p>
    </article>
  );
}
