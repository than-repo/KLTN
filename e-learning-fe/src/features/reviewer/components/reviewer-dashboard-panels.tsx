"use client";

import { useRef } from "react";
import { useSearchParams } from "next/navigation";

import { getReviewerPanelHref } from "../utils/reviewer-nav";
import { ReviewerAvailableContent } from "./reviewer-available-content";
import { ReviewerTasksContent } from "./reviewer-tasks-content";

export function ReviewerDashboardPanels() {
  const panel = useRef<HTMLDivElement>(null);
  const params = useSearchParams();
  const showTasks = params.get("view") === "tasks";

  return (
    <div className="min-w-0" ref={panel} tabIndex={-1}>
      {showTasks ? (
        <ReviewerTasksContent
          onBrowseAvailable={() => {
            window.history.pushState(
              null,
              "",
              getReviewerPanelHref("available", params.toString()),
            );
            panel.current?.focus({ preventScroll: true });
          }}
        />
      ) : (
        <ReviewerAvailableContent />
      )}
    </div>
  );
}
