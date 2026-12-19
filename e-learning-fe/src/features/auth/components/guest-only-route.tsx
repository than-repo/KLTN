"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "../hooks/use-auth";
import { getRoleDashboardHref } from "../utils/auth-links";

type GuestOnlyRouteProps = {
  children: ReactNode;
  fallbackHref?: string | null;
};

export function GuestOnlyRoute({
  children,
  fallbackHref,
}: GuestOnlyRouteProps) {
  const router = useRouter();
  const { status, user } = useAuth();

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(fallbackHref ?? getRoleDashboardHref(user.role));
    }
  }, [fallbackHref, router, status, user]);

  if (status === "loading" || status === "authenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5 text-center text-muted-foreground">
        Checking your session...
      </div>
    );
  }

  return children;
}
