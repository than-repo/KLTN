import { ArrowUpRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import styles from "../home-page.module.css";

export function FinalCtaSection() {
  return (
    <div className={styles.closeGrid}>
      <div>
        <h2 id="next-course-title">Your next course</h2>
        <p>
          Compare published courses in the catalog, or create an account when
          you’re ready to enroll.
        </p>
      </div>
      <div className={`btn-row ${styles.actions}`}>
        <ButtonLink className={styles.primary} href="/courses">
          Browse courses <ArrowUpRight aria-hidden="true" size={17} />
        </ButtonLink>
        <ButtonLink
          className={styles.secondary}
          href="/auth?mode=register"
          variant="secondary"
        >
          Create account
        </ButtonLink>
      </div>
    </div>
  );
}
