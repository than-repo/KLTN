import { Suspense } from "react";

import { ReviewerShell } from "@/app/_components/reviewer-shell";
import {
  ReviewerDashboardPanels,
  type ReviewerPanel,
} from "@/features/reviewer/components/reviewer-dashboard-panels";

export function ReviewerDashboard({
  initialPanel = "tasks",
}: {
  initialPanel?: ReviewerPanel;
}) {
  return (
    <ReviewerShell page="reviewer-dashboard" title="Reviewer Dashboard">
      <Suspense
        fallback={
          <p role="status" className="text-sm text-muted-foreground">
            Loading review dashboard…
          </p>
        }
      >
        <ReviewerDashboardPanels initialPanel={initialPanel} />
      </Suspense>
    </ReviewerShell>
  );
}
