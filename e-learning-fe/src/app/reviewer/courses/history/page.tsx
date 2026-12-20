import { ReviewerShell } from "@/app/_components/reviewer-shell";
import { ReviewHistory } from "@/features/reviewer/components/review-history";

export const metadata = {
  title: "Review History | E-Learning System",
  description: "Look up your past course decisions and review notes.",
};

export default function ReviewHistoryPage() {
  return (
    <ReviewerShell page="review-history" title="Review History">
      <ReviewHistory />
    </ReviewerShell>
  );
}
