import type { ReactNode } from "react";
import { LearningSpotlight } from "@/components/layout/learning-spotlight";
import styles from "./catalog.module.css";

export function CoursesHeader({
  children,
  filters,
}: {
  children?: ReactNode;
  filters?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="catalog-title"
      className={`hero ${styles.banner}`}
      data-enter
    >
      <LearningSpotlight className={`wrap learning-wrap ${styles.bannerInner}`}>
        <div className={`hero-text ${styles.bannerContent}`}>
          <div className={styles.intro}>
            <h1 id="catalog-title">Online course catalog</h1>
            <p>Find a course by topic, level, language, or price.</p>
          </div>
          {children && <div className={styles.search}>{children}</div>}
          {filters && (
            <div className={styles.filters} id="categories">
              {filters}
            </div>
          )}
        </div>
      </LearningSpotlight>
    </section>
  );
}
