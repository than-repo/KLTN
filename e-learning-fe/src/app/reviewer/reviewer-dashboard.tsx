import { Suspense } from "react";

import { ReviewerShell } from "@/app/_components/reviewer-shell";
import { ReviewerDashboardPanels } from "@/features/reviewer/components/reviewer-dashboard-panels";

export function ReviewerDashboard() {
  return (
    <ReviewerShell page="reviewer-dashboard" title="Reviewer Dashboard">
      <Suspense
        fallback={
          <p role="status" className="text-sm text-muted-foreground">
            Loading review dashboard…
          </p>
        }
      >
        <ReviewerDashboardPanels />
      </Suspense>
    </ReviewerShell>
  );
}
