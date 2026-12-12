import { redirect } from "next/navigation";

import { getLegacyReviewerHref } from "@/features/reviewer/utils/reviewer-nav";

export default async function LegacyReviewerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(getLegacyReviewerHref(await searchParams));
}
