import type { Metadata } from "next";
import { Suspense } from "react";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";
import styles from "@/features/courses/components/catalog.module.css";
import { MyCoursesContent } from "@/features/enrollments/components/my-courses-content";
import { footerContent } from "../_components/home-content";
import { FooterSection } from "../_components/sections/footer-section";

export const metadata: Metadata = {
  title: "My Courses | E-Learning System",
  description: "View courses you are enrolled in.",
  other: { "page-type": "software", "site-kind": "software" },
};

const navLinks = [
  { href: "/courses", label: "Courses" },
  { href: "/my-courses", label: "My Courses" },
];
const libraryFooterGroups = footerContent.groups.map((group) => ({
  ...group,
  links: group.links.map((link) =>
    link.href === "#categories"
      ? { ...link, href: "/courses#categories" }
      : link,
  ),
}));

export default function MyCoursesPage() {
  return (
    <>
      <PublicNavbar
        brandLabel="E-Learning System"
        className={`nav ${styles.navbar} sticky!`}
        leading={
          <a className={styles.skip} href="#my-courses-main">
            Skip to content
          </a>
        }
        links={navLinks}
        showSearch={false}
      />
      <main
        className={`${styles.catalog} flex-1 scroll-mt-48`}
        data-learning-library
        id="my-courses-main"
        tabIndex={-1}
      >
        <section
          aria-labelledby="my-courses-heading"
          className={`${styles.banner} py-6! sm:py-8!`}
        >
          <div className="wrap learning-wrap">
            <h1 id="my-courses-heading">My Courses</h1>
          </div>
        </section>
        <RoleProtectedRoute allowedRoles={["LEARNER"]} fallbackHref="/courses">
          <section aria-label="Your enrollments">
            <div className={`wrap learning-wrap ${styles.resultsLayout}`}>
              <Suspense fallback={<MyCoursesLoading />}>
                <MyCoursesContent />
              </Suspense>
            </div>
          </section>
        </RoleProtectedRoute>
      </main>
      <FooterSection
        brand={footerContent.brand}
        className={`closing ${styles.footer}`}
        groups={libraryFooterGroups}
      />
    </>
  );
}

function MyCoursesLoading() {
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 text-muted-foreground"
      role="status"
    >
      Loading your courses...
    </div>
  );
}
