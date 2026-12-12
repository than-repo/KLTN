export const reviewerDashboardHref = "/reviewer/courses/available";
export const reviewerTasksHref = `${reviewerDashboardHref}?view=tasks`;

export type ReviewerPanel = "tasks" | "available";

export function getReviewerPanelHref(panel: ReviewerPanel, params = "") {
  const query = new URLSearchParams(params);
  if (panel === "tasks") query.set("view", "tasks");
  else query.delete("view");
  const search = query.toString();
  return search ? `${reviewerDashboardHref}?${search}` : reviewerDashboardHref;
}

export function getLegacyReviewerHref(
  params: Record<string, string | string[] | undefined>,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) query.append(key, item);
    }
  }
  return getReviewerPanelHref(
    query.get("view") === "available" ? "available" : "tasks",
    query.toString(),
  );
}
