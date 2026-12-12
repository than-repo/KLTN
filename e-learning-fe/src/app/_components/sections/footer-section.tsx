import Link from "next/link";
import type { ReactNode } from "react";
import type { HomeFooterGroup } from "../home-content";
import styles from "../home-page.module.css";
import { FinalCtaSection } from "./final-cta-section";
import { RoleSection } from "./role-section";

type FooterSectionProps = {
  brand: string;
  groups: HomeFooterGroup[];
  showRoles?: boolean;
  closing?: ReactNode;
  className?: string;
  compact?: boolean;
};

export function FooterSection({
  brand,
  groups,
  showRoles,
  closing,
  className,
  compact,
}: FooterSectionProps) {
  const year = new Date().getFullYear();
  const isHome = showRoles !== undefined;
  const links = (
    <div className={styles.footerGrid}>
      <div className={styles.footerIdentity}>
        <Link className={styles.footerBrand} href="/">
          <span aria-hidden="true">EL</span>
          {brand}
        </Link>
      </div>
      {groups.map((group) => (
        <nav aria-label={group.title} key={group.title}>
          <p className={styles.footerLabel}>{group.title}</p>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
  const copyright = (
    <p className={styles.copyright}>
      {brand} © {year}
    </p>
  );
  const compactLinks = compact && !isHome && !closing;

  return (
    <footer
      className={`${isHome ? `closing ${styles.footer}` : styles.plainFooter} ${compact ? styles.compactFooter : ""} ${className ?? ""}`}
      data-has-roles={showRoles}
    >
      <div className={`wrap ${styles.wrap}`}>
        {compactLinks ? (
          <>
            {links}
            {copyright}
          </>
        ) : (
          <>
            {closing ?? (isHome && <FinalCtaSection />)}
            <div className={styles.footerContent}>
              {showRoles && <RoleSection />}
              {links}
              {copyright}
            </div>
          </>
        )}
      </div>
    </footer>
  );
}
