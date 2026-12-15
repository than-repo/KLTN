import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import { CourseDetail } from "@/features/courses/components/course-detail";
import { CourseReviews } from "@/features/courses/components/course-reviews";
import styles from "@/features/courses/components/course-detail.module.css";
import {
  getPublicCourseBySlug,
  getPublicCourseWithOfferBySlug,
} from "@/features/courses/api/course-api";
import { EnrollmentCta } from "@/features/enrollments/components/enrollment-cta";
import { WishlistToggleButton } from "@/features/wishlist/components/wishlist-toggle-button";
import { ApiError } from "@/lib/api/client";
import { FooterSection } from "@/app/_components/sections/footer-section";
import { footerContent } from "@/app/_components/home-content";

type CourseDetailPageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const navLinks = [{ href: "/courses", label: "Courses" }];
const courseFooterGroups = footerContent.groups.map((group) => ({
  ...group,
  links: group.links.map((link) =>
    link.href === "#categories"
      ? { ...link, href: "/courses#categories" }
      : link,
  ),
}));

export async function generateMetadata({
  params,
}: CourseDetailPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const course = await getPublicCourseBySlug(slug);

    return {
      title: `${course.title} | E-Learning System`,
      description: course.shortDescription,
      other: { "page-type": "software", "site-kind": "software" },
    };
  } catch {
    return {
      title: "Course not found | E-Learning System",
    };
  }
}

export default async function CourseDetailPage({
  params,
  searchParams,
}: CourseDetailPageProps) {
  const [{ slug }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const course = await getCourseOrNotFound(slug);
  const enrolledState = getFirstParam(resolvedSearchParams.enrolled);

  return (
    <>
      <PublicNavbar
        brandLabel="E-Learning System"
        className={`nav ${styles.navbar}`}
        links={navLinks}
        showSearchLabel
        leading={
          <a className={styles.skip} href="#course-main">
            Skip to course details
          </a>
        }
      />
      <main
        className={styles.page}
        data-learning-course
        id="course-main"
        tabIndex={-1}
      >
        <CourseDetail
          course={course}
          enrollmentNotice={
            enrolledState === "success"
              ? "Payment successful. You are now enrolled in this course."
              : enrolledState === "existing"
                ? "You are already enrolled in this course."
                : undefined
          }
          enrollmentPanel={
            <EnrollmentCta
              course={course}
              wishlistAction={
                <WishlistToggleButton
                  className={styles.wishlist}
                  course={course}
                  showLabel
                />
              }
            />
          }
        />
        <CourseReviews
          courseSlug={course.slug}
          searchParams={resolvedSearchParams}
        />
      </main>
      <FooterSection
        brand={footerContent.brand}
        className={`closing ${styles.footer}`}
        groups={courseFooterGroups}
      />
    </>
  );
}

async function getCourseOrNotFound(slug: string) {
  try {
    return await getPublicCourseWithOfferBySlug(slug);
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      notFound();
    }

    throw error;
  }
}

function getFirstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
