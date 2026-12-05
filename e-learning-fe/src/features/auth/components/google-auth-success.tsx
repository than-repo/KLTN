"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useAuth } from "../hooks/use-auth";

export function GoogleAuthSuccess() {
  const router = useRouter();
  const { status } = useAuth();
  const redirectStarted = useRef(false);

  useEffect(() => {
    if (status === "loading" || redirectStarted.current) return;
    redirectStarted.current = true;

    router.replace(
      status === "authenticated"
        ? consumeGoogleAuthNextHref()
        : "/login?error=google-auth-failed",
    );
  }, [router, status]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 text-center text-muted-foreground">
      Completing Google sign in...
    </main>
  );
}

function consumeGoogleAuthNextHref() {
  try {
    const nextHref = sessionStorage.getItem("googleAuthNextHref");
    sessionStorage.removeItem("googleAuthNextHref");

    if (nextHref?.startsWith("/") && !nextHref.startsWith("//")) {
      return nextHref;
    }
  } catch {
    // If storage is unavailable, continue to the default signed-in page.
  }

  return "/courses";
}
