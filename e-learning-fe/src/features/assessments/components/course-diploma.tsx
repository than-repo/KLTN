import type { Certificate } from "../api/certification-api";
import styles from "./course-certificate.module.css";

const levelLabels = {
  PASS: "Pass",
  GOOD: "Good",
  EXCELLENT: "Excellent",
} satisfies Record<Certificate["level"], string>;

export function CourseDiploma({ certificate }: { certificate: Certificate }) {
  const issuedDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "long",
  }).format(new Date(certificate.issuedAt));
  const average = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(certificate.averageScore);

  return (
    <article className={styles.diploma} aria-label="Certificate of Completion">
      <div className={styles.frame} aria-hidden="true" />
      <header className={styles.diplomaHeader}>
        <p className={styles.issuer}>E-Learning System</p>
        <h1 className={styles.diplomaTitle}>Certificate of Completion</h1>
        <span className={styles.divider} aria-hidden="true">
          <span />
        </span>
      </header>

      <div className={styles.award}>
        <p className={styles.awardCopy}>This certifies that</p>
        <p className={styles.recipient}>{certificate.learnerName}</p>
        <p className={styles.awardCopy}>has successfully completed</p>
        <p className={styles.courseName}>{certificate.courseTitle}</p>
      </div>

      <footer className={styles.details}>
        <dl className={styles.issueDate}>
          <dt>Issued on</dt>
          <dd>
            <time dateTime={certificate.issuedAt}>{issuedDate}</time>
          </dd>
        </dl>
        <span className={styles.seal} aria-hidden="true">
          <span>EL</span>
        </span>
        <dl className={styles.achievement}>
          <dt>Achievement</dt>
          <dd>
            {levelLabels[certificate.level]} <span>· {average}/10</span>
          </dd>
        </dl>
        <dl className={styles.identifier}>
          <dt>Certificate ID</dt>
          <dd>{certificate.id}</dd>
        </dl>
      </footer>
    </article>
  );
}
