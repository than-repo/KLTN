import Link from "next/link";
import { ArrowUpRight, BookOpen, ClipboardList, Layers3 } from "lucide-react";
import type { ReactNode } from "react";

import { BrandLink } from "@/components/layout/public-navbar/brand-link";
import { LearningSpotlight } from "@/components/layout/learning-spotlight";
import styles from "./auth-page.module.css";

type AuthPageShellProps = {
  children: ReactNode;
  description: string;
  eyebrow?: string;
  title: string;
};

export function AuthPageShell({
  children,
  description,
  eyebrow,
  title,
}: AuthPageShellProps) {
  return (
    <>
      <header className={`nav ${styles.header}`}>
        <div className={`wrap learning-wrap ${styles.headerInner}`}>
          <a className={styles.skip} href="#account-form">
            Skip to account form
          </a>
          <BrandLink label="E-Learning System" />
          <Link className={styles.catalogLink} href="/courses">
            Browse courses <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </header>
      <main className={styles.page} data-learning-account>
        <section
          aria-labelledby="account-title"
          className={`hero ${styles.hero}`}
          data-enter
        >
          <div className="wrap learning-wrap">
            <div className={`hero-text ${styles.layout}`}>
              <LearningSpotlight className={styles.intro}>
                {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
                <h1 id="account-title">{title}</h1>
                <p>{description}</p>
                <div className={styles.preview} aria-hidden="true">
                  <div>
                    <Layers3 size={19} /> My Courses
                  </div>
                  <ul>
                    <li>
                      <BookOpen size={18} /> Course lessons
                    </li>
                    <li>
                      <ClipboardList size={18} /> Assessments
                    </li>
                  </ul>
                </div>
              </LearningSpotlight>
              <div className={styles.panel} id="account-form" tabIndex={-1}>
                {children}
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
