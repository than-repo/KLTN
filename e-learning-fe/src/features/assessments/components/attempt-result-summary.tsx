import { ClipboardCheck, RotateCcw } from "lucide-react";

import { formatEnumLabel } from "@/lib/format-enum-label";

import type {
  AssessmentAttemptResult,
  AssessmentAttemptResultAnswer,
} from "../types/assessment";
import { formatAssessmentDate } from "../utils/assessment-time";
import styles from "./attempt-result.module.css";
import assessmentStyles from "./learner-assessment-entry.module.css";

export function AttemptResultSummary({
  answers,
  onRetake,
  result,
}: {
  answers: AssessmentAttemptResultAnswer[];
  onRetake: () => void;
  result: AssessmentAttemptResult;
}) {
  const passed = result.passed || result.status === "PASSED";
  const tone = passed
    ? "success"
    : result.status === "FAILED"
      ? "danger"
      : result.status === "IN_PROGRESS"
        ? "active"
        : undefined;

  return (
    <section
      aria-labelledby="quiz-result-title"
      className={assessmentStyles.panel}
    >
      <div className={styles.summary}>
        <div className={assessmentStyles.quizMark}>
          <ClipboardCheck aria-hidden="true" size={24} />
        </div>
        <div className="min-w-0">
          <div className={assessmentStyles.overviewMeta}>
            <span>Quiz result · Attempt {result.attemptNumber}</span>
            <span className={assessmentStyles.status} data-tone={tone}>
              {passed ? "Passed" : formatEnumLabel(result.status)}
            </span>
          </div>
          <h2 className={assessmentStyles.title} id="quiz-result-title">
            {result.assessmentTitle}
          </h2>
        </div>
        <QuizScore maxScore={result.maxScore} score={result.score} />
        {result.canRetake && (
          <button
            className={`${assessmentStyles.primaryButton} ${styles.retake}`}
            onClick={onRetake}
            type="button"
          >
            <RotateCcw aria-hidden="true" size={16} /> Retake quiz
          </button>
        )}
      </div>
      <div className={styles.summaryFooter}>
        {answers.length > 0 && <AnswerBreakdown answers={answers} />}
        <dl className={styles.timing}>
          <AttemptTime label="Started" value={result.startedAt} />
          <AttemptTime label="Submitted" value={result.submittedAt} />
        </dl>
      </div>
    </section>
  );
}

function QuizScore({
  maxScore,
  score,
}: Pick<AssessmentAttemptResult, "maxScore" | "score">) {
  const percentage =
    score != null && maxScore != null && maxScore > 0
      ? Math.round((score / maxScore) * 100)
      : null;

  return (
    <dl className={styles.score}>
      <dt>Quiz score</dt>
      {score == null ? (
        <dd>Score unavailable</dd>
      ) : (
        <dd className={styles.scoreValue}>
          <strong>
            {score}
            {maxScore != null && <span> / {maxScore}</span>}
          </strong>
          {percentage !== null && (
            <span className={styles.percentage}>{percentage}%</span>
          )}
        </dd>
      )}
    </dl>
  );
}

function AnswerBreakdown({
  answers,
}: {
  answers: AssessmentAttemptResultAnswer[];
}) {
  const correct = answers.filter(({ isCorrect }) => isCorrect === true).length;
  const incorrect = answers.filter(
    ({ isCorrect }) => isCorrect === false,
  ).length;
  const unclassified = answers.length - correct - incorrect;

  return (
    <dl aria-label="Answer breakdown" className={styles.breakdown}>
      <div data-tone="success">
        <dt>Correct</dt>
        <dd>{correct}</dd>
      </div>
      <div data-tone="danger">
        <dt>Incorrect</dt>
        <dd>{incorrect}</dd>
      </div>
      {unclassified > 0 && (
        <div>
          <dt>No right/wrong mark</dt>
          <dd>{unclassified}</dd>
        </div>
      )}
    </dl>
  );
}

function AttemptTime({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  const date = formatAssessmentDate(value);
  return (
    <div>
      <dt>{label}</dt>
      <dd>{date ? <time dateTime={value ?? undefined}>{date}</time> : "—"}</dd>
    </div>
  );
}
