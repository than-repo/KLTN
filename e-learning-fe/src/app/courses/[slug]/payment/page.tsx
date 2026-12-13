import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { getPublicCourseWithOfferBySlug } from "@/features/courses/api/course-api";
import { SepayCheckout } from "@/features/payments/components/sepay-checkout";
import { ApiError } from "@/lib/api/client";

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
  const course = await getCourseOrNotFound(slug);

  return (
    <LearningLibraryShell compact page="checkout">
      <section aria-label="Course checkout">
        <div className="wrap learning-wrap py-5 sm:py-7">
          <SepayCheckout course={course} />
        </div>
      </section>
    </LearningLibraryShell>
  );
}

async function getCourseOrNotFound(slug: string) {
  try {
    return await getPublicCourseWithOfferBySlug(slug);
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      notFound();
    }

    throw error;
  }
}
