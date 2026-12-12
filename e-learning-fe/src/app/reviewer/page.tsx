import type { Metadata } from "next";

import { ReviewerDashboard } from "./reviewer-dashboard";

export const metadata: Metadata = {
  title: "Reviewer Dashboard | E-Learning System",
  description: "Review assigned courses or claim a course for review.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ReviewerDashboardPage() {
  return <ReviewerDashboard />;
}
