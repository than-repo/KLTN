import { ArrowUpRight, ChevronLeft, ChevronRight, History } from "lucide-react";

import { formatEnumLabel } from "@/lib/format-enum-label";

import type {
  AssessmentHistory,
  AssessmentHistoryItem,
  LearnerLatestAttempt,
} from "../types/assessment";
import { formatAssessmentDate } from "../utils/assessment-time";
import styles from "./learner-assessment-entry.module.css";

export function LatestAssessmentAttempt({
  attempt,
  isFinalizing,
  onViewResult,
}: {
  attempt: LearnerLatestAttempt;
  isFinalizing: boolean;
  onViewResult: (attemptId: string) => void;
}) {
  const canViewResult = ["SUBMITTED", "GRADED", "PASSED", "FAILED"].includes(
    attempt.status,
  );

  return (
    <section
      aria-labelledby="latest-assessment-attempt"
      className={`${styles.panel} ${styles.latest}`}
    >
      <div className={styles.attemptDetails}>
        <h3 className={styles.sectionTitle} id="latest-assessment-attempt">
          Latest attempt
        </h3>
        <div className={styles.attemptMeta}>
          <span>Attempt {attempt.attemptNumber}</span>
          <AttemptStatus isFinalizing={isFinalizing} status={attempt.status} />
        </div>
      </div>
      <div className={styles.attemptActions}>
        <AttemptScore attempt={attempt} />
        {canViewResult && (
          <button
            className={styles.secondaryButton}
            onClick={() => onViewResult(attempt.attemptId)}
            type="button"
          >
            Latest result <ArrowUpRight aria-hidden="true" size={16} />
          </button>
        )}
      </div>
    </section>
  );
}

export function LearnerAssessmentHistory({
  history,
  isLoading,
  onContinue,
  onPageChange,
  onViewResult,
}: {
  history: AssessmentHistory | null;
  isLoading: boolean;
  onContinue: (attemptId: string) => void;
  onPageChange: (offset: -1 | 1) => void;
  onViewResult: (attemptId: string) => void;
}) {
  const pagination = history?.pagination;

  return (
    <section
      aria-busy={isLoading}
      aria-labelledby="assessment-attempt-history"
      className={styles.panel}
    >
      <header className={styles.historyHeader}>
        <History aria-hidden="true" size={19} />
        <h3 className={styles.sectionTitle} id="assessment-attempt-history">
          Attempt history
        </h3>
      </header>
      {history?.attempts.length ? (
        <ul className={styles.historyList}>
          {history.attempts.map((attempt) => (
            <AttemptRow
              attempt={attempt}
              key={attempt.attemptId}
              onContinue={onContinue}
              onViewResult={onViewResult}
            />
          ))}
        </ul>
      ) : (
        <p
          className={styles.historyEmpty}
          role={isLoading ? "status" : undefined}
        >
          {isLoading
            ? "Loading attempts…"
            : "You haven’t started this quiz yet."}
        </p>
      )}
      {pagination && pagination.totalPages > 1 && (
        <nav aria-label="Attempt history pages" className={styles.pagination}>
          <button
            className={styles.secondaryButton}
            disabled={!pagination.hasPreviousPage || isLoading}
            onClick={() => onPageChange(-1)}
            type="button"
          >
            <ChevronLeft aria-hidden="true" size={16} /> Previous
          </button>
          <span aria-live="polite">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            className={styles.secondaryButton}
            disabled={!pagination.hasNextPage || isLoading}
            onClick={() => onPageChange(1)}
            type="button"
          >
            Next <ChevronRight aria-hidden="true" size={16} />
          </button>
        </nav>
      )}
    </section>
  );
}

function AttemptRow({
  attempt,
  onContinue,
  onViewResult,
}: {
  attempt: AssessmentHistoryItem;
  onContinue: (attemptId: string) => void;
  onViewResult: (attemptId: string) => void;
}) {
  const date = attempt.submittedAt ?? attempt.startedAt;
  const formattedDate = formatAssessmentDate(date);

  return (
    <li className={styles.historyRow}>
      <div className={styles.attemptDetails}>
        <div className={styles.attemptMeta}>
          <strong>Attempt {attempt.attemptNumber}</strong>
          <AttemptStatus
            isFinalizing={attempt.isFinalizing}
            status={attempt.status}
          />
        </div>
        {formattedDate && (
          <p>
            {attempt.submittedAt ? "Submitted" : "Started"}{" "}
            <time dateTime={date}>{formattedDate}</time>
          </p>
        )}
      </div>
      <div className={styles.attemptActions}>
        <AttemptScore attempt={attempt} />
        {attempt.canContinue ? (
          <button
            aria-label={`Continue attempt ${attempt.attemptNumber}`}
            className={styles.textButton}
            onClick={() => onContinue(attempt.attemptId)}
            type="button"
          >
            Continue <ChevronRight aria-hidden="true" size={16} />
          </button>
        ) : attempt.canViewResult ? (
          <button
            aria-label={`View result for attempt ${attempt.attemptNumber}`}
            className={styles.textButton}
            onClick={() => onViewResult(attempt.attemptId)}
            type="button"
          >
            View result <ArrowUpRight aria-hidden="true" size={15} />
          </button>
        ) : null}
      </div>
    </li>
  );
}

function AttemptStatus({
  isFinalizing,
  status,
}: {
  isFinalizing: boolean;
  status: string;
}) {
  const tone = isFinalizing
    ? undefined
    : {
        PASSED: "success",
        GRADED: "success",
        IN_PROGRESS: "active",
      }[status];

  return (
    <span className={styles.status} data-tone={tone}>
      {isFinalizing ? "Finalizing" : formatEnumLabel(status)}
    </span>
  );
}

function AttemptScore({
  attempt: { score, maxScore },
}: {
  attempt: Pick<LearnerLatestAttempt, "score" | "maxScore">;
}) {
  if (score == null) return <span className={styles.ungraded}>Not graded</span>;

  return (
    <span className={styles.score}>
      <span className="sr-only">Score </span>
      {score}
      {maxScore != null && (
        <span className="text-muted-foreground"> / {maxScore}</span>
      )}
    </span>
  );
}
