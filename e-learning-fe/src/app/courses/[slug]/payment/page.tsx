import type { Metadata } from "next";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { loadPublicCoursePage } from "@/features/courses/api/public-course.server";
import { CourseRateLimitNotice } from "@/features/courses/components/course-rate-limit-notice";
import { SepayCheckout } from "@/features/payments/components/sepay-checkout";

type CoursePaymentPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const metadata: Metadata = {
  title: "Payment | E-Learning System",
  description: "Review a course and continue to SePay payment.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default async function CoursePaymentPage({
  params,
}: CoursePaymentPageProps) {
  const { slug } = await params;
  const result = await loadPublicCoursePage(slug);

  return (
    <LearningLibraryShell compact page="checkout">
      {result.course ? (
        <section aria-label="Course checkout">
          <div className="wrap learning-wrap py-5 sm:py-7">
            <SepayCheckout course={result.course} />
          </div>
        </section>
      ) : (
        <CourseRateLimitNotice
          key={result.rateLimitedAt}
          retryAfterSeconds={result.retryAfterSeconds}
        />
      )}
    </LearningLibraryShell>
  );
}
