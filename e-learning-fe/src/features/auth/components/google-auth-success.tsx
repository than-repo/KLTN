"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { UtilityPageShell } from "@/components/layout/utility-page-shell";

import { useAuth } from "../hooks/use-auth";
import { getRoleDashboardHref, getSafeAuthNext } from "../utils/auth-links";

export function GoogleAuthSuccess() {
  const router = useRouter();
  const { status, user } = useAuth();
  const redirectStarted = useRef(false);

  useEffect(() => {
    if (status === "loading" || redirectStarted.current) return;
    if (status === "authenticated" && !user) return;
    redirectStarted.current = true;

    router.replace(
      status === "authenticated" && user
        ? (consumeGoogleAuthNextHref() ?? getRoleDashboardHref(user.role))
        : "/auth?error=google-auth-failed",
    );
  }, [router, status, user]);

  return (
    <UtilityPageShell centered>
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-5 sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-muted text-primary">
            <LoaderCircle
              aria-hidden="true"
              className="size-5 motion-safe:animate-spin"
            />
          </span>
          <div className="min-w-0">
            <h1
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
              id="page-title"
            >
              Completing Google sign-in
            </h1>
            <p className="mt-2 leading-6 text-muted-foreground" role="status">
              We’re checking your session. You’ll be redirected automatically.
            </p>
          </div>
        </div>
      </div>
    </UtilityPageShell>
  );
}

function consumeGoogleAuthNextHref() {
  try {
    const nextHref = getSafeAuthNext(
      sessionStorage.getItem("googleAuthNextHref"),
    );
    sessionStorage.removeItem("googleAuthNextHref");

    if (nextHref) {
      return nextHref;
    }
  } catch {
    // If storage is unavailable, continue to the default signed-in page.
  }

  return null;
}
