import type { ReactNode } from "react";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import styles from "@/features/courses/components/catalog.module.css";
import { footerContent } from "./home-content";
import { FooterSection } from "./sections/footer-section";

const libraryFooterGroups = footerContent.groups.map((group) => ({
  ...group,
  links: group.links.map((link) =>
    link.href === "#categories"
      ? { ...link, href: "/courses#categories" }
      : link,
  ),
}));

export function LearningLibraryShell({
  children,
  page,
  title,
}: {
  children: ReactNode;
  page: "my-courses" | "wishlist";
  title: string;
}) {
  const mainId = `${page}-main`;
  const headingId = `${page}-heading`;

  return (
    <>
      <PublicNavbar
        brandLabel="E-Learning System"
        className={`nav ${styles.navbar} sticky!`}
        leading={
          <a className={styles.skip} href={`#${mainId}`}>
            Skip to content
          </a>
        }
        links={[
          { href: "/courses", label: "Courses" },
          { href: `/${page}`, label: title },
        ]}
        showSearch={false}
      />
      <main
        className={`${styles.catalog} flex-1 scroll-mt-48`}
        data-learning-library
        id={mainId}
        tabIndex={-1}
      >
        <section
          aria-labelledby={headingId}
          className={`${styles.banner} py-6! sm:py-8!`}
        >
          <div className="wrap learning-wrap">
            <h1 id={headingId}>{title}</h1>
          </div>
        </section>
        {children}
      </main>
      <FooterSection
        brand={footerContent.brand}
        className={`closing ${styles.footer}`}
        groups={libraryFooterGroups}
      />
    </>
  );
}
