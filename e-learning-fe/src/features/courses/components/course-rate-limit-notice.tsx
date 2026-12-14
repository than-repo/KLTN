"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

export function CourseRateLimitNotice({
  retryAfterSeconds,
}: {
  retryAfterSeconds: number;
}) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();
  const [remaining, setRemaining] = useState(retryAfterSeconds);

  useEffect(() => {
    if (retryAfterSeconds === 0) return;

    const retryAt = Date.now() + retryAfterSeconds * 1000;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAfterSeconds]);

  return (
    <section
      className="wrap learning-wrap py-10 sm:py-14"
      aria-labelledby="rate-limit-title"
    >
      <h1 id="rate-limit-title" className="text-2xl font-semibold">
        Too many requests
      </h1>
      <p className="mt-2 text-sm text-muted-foreground" role="status">
        {remaining > 0
          ? `Please wait ${remaining} ${remaining === 1 ? "second" : "seconds"} before trying again.`
          : "You can try loading the course again."}
      </p>
      <button
        className="mt-5 min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        disabled={remaining > 0 || isRetrying}
        onClick={() => startRetry(() => router.refresh())}
        type="button"
      >
        {isRetrying ? "Loading…" : "Try again"}
      </button>
    </section>
  );
}
