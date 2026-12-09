import { redirect } from "next/navigation";
import {
  getAccountHref,
  getSafeAuthNext,
} from "@/features/auth/utils/auth-links";

export default async function LegacyLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { mode, next, error } = await searchParams;
  redirect(
    getAccountHref(
      mode === "register" ? "register" : "login",
      getSafeAuthNext(next),
      error === "google-auth-failed",
    ),
  );
}
