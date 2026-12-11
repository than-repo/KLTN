import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { getPublicUserProfile } from "@/features/users/api/public-user-api";
import { InstructorProfileCourses } from "@/features/users/components/instructor-profile-courses";
import { PublicUserProfileView } from "@/features/users/components/public-user-profile";
import { ApiError } from "@/lib/api/client";

type PublicUserPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Public Profile | E-Learning System",
  description: "View a member's public profile.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default async function PublicUserPage({
  params,
  searchParams,
}: PublicUserPageProps) {
  const { id } = await params;
  const profile = await getProfileOrNotFound(id);
  const { page } = await searchParams;
  const requestedPage =
    typeof page === "string" && /^\d{1,8}$/.test(page)
      ? Math.max(1, Number(page))
      : 1;

  return (
    <LearningLibraryShell compact page="public-profile">
      <section aria-label="Member profile">
        <div className="wrap learning-wrap py-5 sm:py-7">
          <Link
            className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-primary transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            href="/courses"
          >
            <ArrowLeft
              aria-hidden="true"
              className="size-4"
              strokeWidth={1.5}
            />
            Browse courses
          </Link>
          <PublicUserProfileView profile={profile} />
          {profile.role === "INSTRUCTOR" && (
            <Suspense
              fallback={
                <p className="mt-10 text-sm text-muted-foreground">
                  Loading courses…
                </p>
              }
            >
              <InstructorProfileCourses
                instructorId={profile.id}
                page={requestedPage}
              />
            </Suspense>
          )}
        </div>
      </section>
    </LearningLibraryShell>
  );
}

async function getProfileOrNotFound(id: string) {
  try {
    return await getPublicUserProfile(id);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.statusCode === 400 || error.statusCode === 404)
    ) {
      notFound();
    }

    throw error;
  }
}
