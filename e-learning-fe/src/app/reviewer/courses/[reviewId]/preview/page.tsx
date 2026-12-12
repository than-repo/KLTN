import type { Metadata } from "next";

import { ReviewerShell } from "@/app/_components/reviewer-shell";
import { ReviewerPreviewContent } from "@/features/reviewer/components/reviewer-preview-content";

export const metadata: Metadata = {
  title: "Course Preview | E-Learning System",
  description:
    "Inspect the course details and curriculum before submitting a review.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ReviewerCoursePreviewPage() {
  return (
    <ReviewerShell page="reviewer-preview" title="Course Preview">
      <ReviewerPreviewContent />
    </ReviewerShell>
  );
}
