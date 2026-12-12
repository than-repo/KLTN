"use client";

import { ClipboardList, LibraryBig } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { WorkspaceSidebar } from "@/components/layout/workspace-sidebar";
import {
  getReviewerPanelHref,
  reviewerDashboardHref,
} from "../utils/reviewer-nav";

export function ReviewerSidebar() {
  const pathname = usePathname();
  const params = useSearchParams();
  const onDashboard = pathname === reviewerDashboardHref;
  const query = onDashboard ? params.toString() : "";
  const availableHref = getReviewerPanelHref("available", query);
  const tasksHref = getReviewerPanelHref("tasks", query);
  const showTasks = !onDashboard || params.get("view") === "tasks";

  return (
    <WorkspaceSidebar
      activeHref={showTasks ? tasksHref : availableHref}
      links={[
        { href: availableHref, label: "Available Courses", icon: LibraryBig },
        { href: tasksHref, label: "My Review Tasks", icon: ClipboardList },
      ]}
      scroll={!onDashboard}
      title="Reviewer"
    />
  );
}
