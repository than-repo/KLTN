import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthPageShell } from "@/features/auth/components/auth-page-shell";
import { GuestOnlyRoute } from "@/features/auth/components/guest-only-route";
import { LoginForm } from "@/features/auth/components/login-form";
import { RegisterForm } from "@/features/auth/components/register-form";
import {
  getAccountHref,
  getSafeAuthNext,
} from "@/features/auth/utils/auth-links";
import styles from "@/features/auth/components/auth-page.module.css";

export const metadata: Metadata = {
  title: "Account | E-Learning System",
  description: "Sign in or create your learning account.",
};

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const isRegister = query.mode === "register";
  const next = getSafeAuthNext(query.next);
  const destination = isRegister ? "/courses" : (next ?? "/courses");

  return (
    <GuestOnlyRoute fallbackHref={destination}>
      <AuthPageShell
        description="Find courses, save your shortlist, and pick up lessons where you left off."
        title="Your account for online courses"
      >
        <nav aria-label="Account access" className={styles.modes}>
          <Link
            aria-current={!isRegister ? "page" : undefined}
            href={getAccountHref("login", next)}
          >
            Sign in
          </Link>
          <Link
            aria-current={isRegister ? "page" : undefined}
            href={getAccountHref("register", next)}
          >
            Create account
          </Link>
        </nav>
        <Suspense fallback={null}>
          {isRegister ? (
            <RegisterForm />
          ) : (
            <LoginForm destination={destination} />
          )}
        </Suspense>
      </AuthPageShell>
    </GuestOnlyRoute>
  );
}
