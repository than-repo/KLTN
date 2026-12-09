import { redirect } from "next/navigation";
import {
  getAccountHref,
  getSafeAuthNext,
} from "@/features/auth/utils/auth-links";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await searchParams;
  redirect(getAccountHref("register", getSafeAuthNext(next)));
}
