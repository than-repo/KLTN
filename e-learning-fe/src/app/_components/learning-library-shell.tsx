import type { ReactNode } from "react";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import type { PublicNavLink } from "@/components/layout/public-navbar/nav-link";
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
  compact,
  links,
  page,
  showRoleLinks = page !== "admin",
  showSearch = false,
  title,
  titleClassName = "",
}: {
  children: ReactNode;
  compact?: boolean;
  links?: PublicNavLink[];
  page: string;
  showRoleLinks?: boolean;
  showSearch?: boolean;
  title?: string;
  titleClassName?: string;
}) {
  const mainId = `${page}-main`;
  const headingId = `${page}-heading`;
  const TitleContainer = compact ? "header" : "section";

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
        links={
          links ?? [
            { href: "/courses", label: "Courses" },
            ...(title && (page === "my-courses" || page === "wishlist")
              ? [{ href: `/${page}`, label: title }]
              : []),
          ]
        }
        showRoleLinks={showRoleLinks}
        showSearch={showSearch}
        showSearchLabel={showSearch}
      />
      <main
        className={`${styles.catalog} flex-1 scroll-mt-48`}
        data-learning-library
        id={mainId}
        tabIndex={-1}
      >
        {title ? (
          <TitleContainer
            aria-labelledby={headingId}
            className={`${styles.banner} py-6! sm:py-8! ${titleClassName}`}
          >
            <div className="wrap learning-wrap">
              <div className={`hero-text ${styles.bannerContent}`}>
                <h1 className={styles.intro} id={headingId}>
                  {title}
                </h1>
              </div>
            </div>
          </TitleContainer>
        ) : null}
        {children}
      </main>
      <FooterSection
        brand={footerContent.brand}
        className={`closing ${styles.footer}`}
        compact={compact}
        groups={libraryFooterGroups}
      />
    </>
  );
}
