export function getSafeAuthNext(value: string | string[] | undefined | null) {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path?.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return null;
  }

  const base = "https://account.invalid";
  try {
    const url = new URL(path, base);
    if (
      url.origin !== base ||
      ["/auth", "/login", "/register"].includes(
        url.pathname.replace(/\/+$/, ""),
      )
    ) {
      return null;
    }
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function getAccountHref(
  mode: "login" | "register",
  next: string | null,
  googleFailed = false,
) {
  const query = new URLSearchParams();
  if (mode === "register") query.set("mode", "register");
  if (next) query.set("next", next);
  if (googleFailed) query.set("error", "google-auth-failed");
  const params = query.toString();
  return params ? `/auth?${params}` : "/auth";
}
import { reviewerDashboardHref } from "@/features/reviewer/utils/reviewer-nav";
import type { UserRole } from "../types/auth";

const dashboards: Record<UserRole, string> = {
  ADMIN: "/admin",
  INSTRUCTOR: "/instructor",
  LEARNER: "/my-courses",
  REVIEWER: reviewerDashboardHref,
};

export function getRoleDashboardHref(role: UserRole) {
  return dashboards[role];
}
