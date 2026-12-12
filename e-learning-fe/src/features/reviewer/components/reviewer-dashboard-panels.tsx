"use client";

import { ClipboardList, LibraryBig } from "lucide-react";
import { useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { ReviewerAvailableContent } from "./reviewer-available-content";
import { ReviewerTasksContent } from "./reviewer-tasks-content";

export type ReviewerPanel = "tasks" | "available";

const tabs = [
  { id: "tasks", label: "My Review Tasks", icon: ClipboardList },
  { id: "available", label: "Available Courses", icon: LibraryBig },
] as const;

export function ReviewerDashboardPanels({
  initialPanel,
}: {
  initialPanel: ReviewerPanel;
}) {
  const availableTab = useRef<HTMLButtonElement>(null);
  const params = useSearchParams();
  const pathname = usePathname();
  const view = params.get("view");
  const active = view === "tasks" || view === "available" ? view : initialPanel;

  function selectPanel(panel: ReviewerPanel) {
    if (active === panel) return;
    const query = new URLSearchParams(params.toString());
    if (panel === initialPanel) query.delete("view");
    else query.set("view", panel);
    const search = query.toString();
    window.history.pushState(null, "", pathname + (search ? `?${search}` : ""));
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div
        aria-label="Review dashboard"
        className="grid min-w-0 grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1.5 sm:flex sm:flex-wrap"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          const next =
            event.key === "Home"
              ? "tasks"
              : event.key === "End"
                ? "available"
                : active === "tasks"
                  ? "available"
                  : "tasks";
          selectPanel(next);
          event.currentTarget
            .querySelector<HTMLButtonElement>(`#reviewer-tab-${next}`)
            ?.focus();
        }}
        role="tablist"
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            aria-controls={`reviewer-panel-${id}`}
            aria-selected={active === id}
            className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-1 text-center text-sm leading-tight font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring sm:gap-2 sm:px-3 ${active === id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`}
            id={`reviewer-tab-${id}`}
            key={id}
            onClick={() => selectPanel(id)}
            ref={id === "available" ? availableTab : undefined}
            role="tab"
            tabIndex={active === id ? 0 : -1}
            type="button"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {label}
          </button>
        ))}
      </div>
      {tabs.map(({ id }) => (
        <div
          aria-labelledby={`reviewer-tab-${id}`}
          hidden={active !== id}
          id={`reviewer-panel-${id}`}
          key={id}
          role="tabpanel"
        >
          {active === id ? (
            id === "tasks" ? (
              <ReviewerTasksContent
                onBrowseAvailable={() => {
                  selectPanel("available");
                  availableTab.current?.focus();
                }}
              />
            ) : (
              <ReviewerAvailableContent />
            )
          ) : null}
        </div>
      ))}
    </div>
  );
}
