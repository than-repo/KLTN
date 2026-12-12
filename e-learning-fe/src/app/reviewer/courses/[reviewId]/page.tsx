import type { Metadata } from "next";

import { ReviewerShell } from "@/app/_components/reviewer-shell";
import { ReviewerWorkspaceContent } from "@/features/reviewer/components/reviewer-workspace-content";

export const metadata: Metadata = {
  title: "Review Workspace | E-Learning System",
  description: "Review course content and submit your decision.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ReviewerWorkspacePage() {
  return (
    <ReviewerShell page="review-workspace" title="Review Workspace">
      <ReviewerWorkspaceContent />
    </ReviewerShell>
  );
}
