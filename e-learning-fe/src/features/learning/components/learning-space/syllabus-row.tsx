import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../learning-workspace.module.css";

export function SyllabusRow({
  active,
  children,
  href,
  onNavigate,
}: {
  active?: boolean;
  children: ReactNode;
  href?: string;
  onNavigate?: () => void;
}) {
  const current = active ? "page" : undefined;

  return href ? (
    <Link
      aria-current={current}
      className={styles.outlineLesson}
      href={href}
      onClick={onNavigate}
    >
      {children}
    </Link>
  ) : (
    <div
      aria-current={current}
      className={`${styles.outlineLesson} ${styles.syllabusOverviewRow}`}
    >
      {children}
    </div>
  );
}
