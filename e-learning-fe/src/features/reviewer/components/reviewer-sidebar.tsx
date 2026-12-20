"use client";

import { ClipboardList, History, LibraryBig } from "lucide-react";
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
  const historyHref = "/reviewer/courses/history";
  const showTasks = !onDashboard || params.get("view") === "tasks";

  return (
    <WorkspaceSidebar
      activeHref={
        pathname === historyHref
          ? historyHref
          : showTasks
            ? tasksHref
            : availableHref
      }
      links={[
        { href: availableHref, label: "Available Courses", icon: LibraryBig },
        { href: tasksHref, label: "My Review Tasks", icon: ClipboardList },
        { href: historyHref, label: "Review History", icon: History },
      ]}
      scroll={!onDashboard}
      title="Reviewer"
    />
  );
}
