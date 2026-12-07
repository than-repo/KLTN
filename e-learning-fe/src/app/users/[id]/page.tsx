import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { footerContent } from "@/app/_components/home-content";
import { FooterSection } from "@/app/_components/sections/footer-section";
import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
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
};

const navLinks = [{ href: "/courses", label: "Courses" }];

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
    <main className="min-h-screen bg-surface-pearl text-foreground">
      <PublicNavbar brandLabel="E-Learning System" links={navLinks} />
      <section className="mx-auto w-full max-w-6xl px-4 pt-6 pb-12 sm:px-8 sm:pt-8 sm:pb-16">
        <Link
          className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-md text-sm font-medium text-ink-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:mb-5"
          href="/courses"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.5} />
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
      </section>
      <FooterSection
        brand={footerContent.brand}
        groups={footerContent.groups}
      />
    </main>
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
