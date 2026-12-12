import type { PublicNavLink } from "@/components/layout/public-navbar/nav-link";

export const reviewerDashboardHref = "/reviewer/courses/available";
export const reviewerTasksHref = `${reviewerDashboardHref}?view=tasks`;

export const reviewerNavLinks: PublicNavLink[] = [
  { href: reviewerDashboardHref, label: "Reviewer Dashboard" },
];

export function getLegacyReviewerHref(
  params: Record<string, string | string[] | undefined>,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) query.append(key, item);
    }
  }
  if (query.get("view") === "available") query.delete("view");
  else query.set("view", "tasks");

  const search = query.toString();
  return search ? `${reviewerDashboardHref}?${search}` : reviewerDashboardHref;
}
