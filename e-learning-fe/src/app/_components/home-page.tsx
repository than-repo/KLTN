import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import { getPublicCategoryTree } from "@/features/courses/api/course-api";
import { getPublicCourseRatings } from "@/features/courses/api/course-feedback-api";

import { brandLabel, footerContent, navLinks } from "./home-content";
import { loadCourseBatch } from "./home-courses";
import styles from "./home-page.module.css";
import { FeaturedCoursesSection } from "./sections/featured-courses-section";
import { FooterSection } from "./sections/footer-section";
import { HeroSection } from "./sections/hero-section";

export async function HomePage() {
  const [categories, sale, latest] = await Promise.all([
    getPublicCategoryTree().catch(() => null),
    loadCourseBatch("sale").catch(() => null),
    loadCourseBatch("latest").catch(() => null),
  ]);
  const saleIds = new Set(sale?.data.map((course) => course.id));
  // If an individual price lookup timed out, still exclude known sale cards.
  const recent = latest?.data.some((course) => saleIds.has(course.id))
    ? await loadCourseBatch("latest", 0, [...saleIds]).catch(() => null)
    : latest;
  const ratings = await getPublicCourseRatings(
    [...(sale?.data ?? []), ...(recent?.data ?? [])].map((course) => course.id),
  );
  return (
    <>
      <PublicNavbar
        brandLabel={brandLabel}
        className={`nav ${styles.navbar}`}
        leading={
          <a className={styles.skip} href="#home-main">
            Skip to content
          </a>
        }
        links={navLinks}
        showSearchLabel
      />
      <main
        className={styles.page}
        data-learning-home
        data-type="software"
        id="home-main"
        tabIndex={-1}
      >
        <HeroSection publishedCount={latest?.total} />
        <FeaturedCoursesSection
          categories={categories?.slice(0, 10) ?? null}
          latest={recent}
          sale={sale}
          ratings={ratings}
        />
      </main>
      <FooterSection
        brand={footerContent.brand}
        groups={footerContent.groups}
        showRoles
      />
    </>
  );
}
