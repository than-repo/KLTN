import type { Metadata } from "next";

import { ReviewerDashboard } from "../../reviewer-dashboard";

export const metadata: Metadata = {
  title: "Available Courses | E-Learning System",
  description: "Claim courses submitted for review.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ReviewerAvailableCoursesPage() {
  return <ReviewerDashboard initialPanel="available" />;
}
