import type { Metadata } from "next";

import { ReviewerDashboard } from "../reviewer-dashboard";

export const metadata: Metadata = {
  title: "My Review Tasks | E-Learning System",
  description: "Review courses assigned to you.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ReviewerMyTasksPage() {
  return <ReviewerDashboard initialPanel="tasks" />;
}
