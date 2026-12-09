"use client";

import { useSearchParams } from "next/navigation";

import { getGoogleLoginUrl } from "../api/auth-api";
import { getSafeAuthNext } from "../utils/auth-links";

type GoogleAuthButtonProps = {
  label?: string;
};

export function GoogleAuthButton({
  label = "Continue with Google",
}: GoogleAuthButtonProps) {
  const searchParams = useSearchParams();
  const nextHref = getSafeAuthNext(searchParams.get("next"));

  function handleClick() {
    if (nextHref) {
      sessionStorage.setItem("googleAuthNextHref", nextHref);
    } else {
      sessionStorage.removeItem("googleAuthNextHref");
    }
  }

  return (
    <a
      className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-pill border border-border bg-transparent px-6 text-base font-normal text-foreground transition-colors hover:border-primary hover:text-primary active:scale-95"
      href={getGoogleLoginUrl()}
      onClick={handleClick}
    >
      {label}
    </a>
  );
}
