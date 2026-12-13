import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  RotateCcw,
  Target,
  Timer,
  type LucideIcon,
} from "lucide-react";

import type {
  LearnerAssessment,
  LearnerAssessmentState,
} from "../types/assessment";
import { formatAssessmentDate } from "../utils/assessment-time";
import styles from "./learner-assessment-entry.module.css";

const stateLabels: Record<LearnerAssessmentState, string> = {
  CAN_START: "Ready to start",
  CAN_CONTINUE: "In progress",
  FINALIZING: "Grading answers",
  MAX_ATTEMPTS_REACHED: "No attempts remaining",
  NOT_AVAILABLE: "Unavailable",
};

export function LearnerAssessmentOverview({
  assessment,
  onAttempt,
}: {
  assessment: LearnerAssessment;
  onAttempt: (attemptId?: string) => void;
}) {
  const canStart = assessment.state === "CAN_START";
  const canContinue = assessment.state === "CAN_CONTINUE";
  const attemptId = canContinue
    ? assessment.latestAttempt?.attemptId
    : undefined;
  const startLabel =
    assessment.maxAttempts === 1 ? "Prepare for quiz" : "Start quiz";

  return (
    <section
      aria-labelledby="learner-assessment-title"
      className={styles.panel}
    >
      <div className={styles.overview}>
        <div className={styles.quizMark}>
          <ClipboardList aria-hidden="true" size={24} />
        </div>
        <div className="min-w-0">
          <div className={styles.overviewMeta}>
            <span>
              {assessment.isCertificateQuiz ? "Certificate quiz" : "Quiz"}
            </span>
            <span
              className={styles.status}
              data-tone={canStart || canContinue ? "active" : undefined}
            >
              {stateLabels[assessment.state] ?? "Assessment"}
            </span>
          </div>
          <h2 className={styles.title} id="learner-assessment-title">
            {assessment.title}
          </h2>
          {assessment.description && (
            <p className={styles.description}>{assessment.description}</p>
          )}
          {(canStart || canContinue) && (
            <button
              className={styles.primaryButton}
              disabled={canContinue && !attemptId}
              onClick={() => onAttempt(attemptId)}
              type="button"
            >
              {canContinue ? "Continue attempt" : startLabel}
              <ArrowRight aria-hidden="true" size={17} />
            </button>
          )}
        </div>
      </div>
      <AssessmentDetails assessment={assessment} />
    </section>
  );
}

function AssessmentDetails({ assessment }: { assessment: LearnerAssessment }) {
  const { attemptsUsed, maxAttempts, timeLimitMinutes, totalPoints } =
    assessment;
  const availableFrom = formatAssessmentDate(assessment.availableFrom);
  const availableUntil = formatAssessmentDate(assessment.availableUntil);

  return (
    <>
      <dl className={styles.details}>
        <AssessmentDetail
          icon={Target}
          label="Total points"
          value={totalPoints ?? "—"}
        />
        <AssessmentDetail
          icon={Timer}
          label="Time limit"
          value={timeLimitMinutes ? `${timeLimitMinutes} min` : "No limit"}
        />
        <AssessmentDetail
          icon={RotateCcw}
          label="Attempts used"
          value={
            maxAttempts
              ? `${attemptsUsed} of ${maxAttempts}`
              : `${attemptsUsed} · Unlimited`
          }
        />
      </dl>
      {(availableFrom || availableUntil) && (
        <div className={styles.availability}>
          <CalendarDays aria-hidden="true" size={16} />
          <div>
            {availableFrom && (
              <span>
                Opens{" "}
                <time dateTime={assessment.availableFrom ?? undefined}>
                  {availableFrom}
                </time>
              </span>
            )}
            {availableUntil && (
              <span>
                Closes{" "}
                <time dateTime={assessment.availableUntil ?? undefined}>
                  {availableUntil}
                </time>
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function AssessmentDetail({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
}) {
  return (
    <div className={styles.detail}>
      <dt>
        <Icon aria-hidden="true" size={18} />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}
