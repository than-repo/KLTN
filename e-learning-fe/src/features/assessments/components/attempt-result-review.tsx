import { Check, ListChecks, Minus, X } from "lucide-react";

import type { AssessmentAttemptResultAnswer } from "../types/assessment";
import styles from "./attempt-result.module.css";
import assessmentStyles from "./learner-assessment-entry.module.css";

export function AttemptResultReview({
  answers,
  canReview,
}: {
  answers: AssessmentAttemptResultAnswer[];
  canReview: boolean;
}) {
  return (
    <section
      aria-labelledby="answer-review-heading"
      className={styles.review}
      id="answer-review"
      tabIndex={-1}
    >
      <h3 className={styles.reviewHeading} id="answer-review-heading">
        <ListChecks aria-hidden="true" size={20} /> Answer review
      </h3>
      {answers.length > 0 ? (
        <ol className={styles.answerList} role="list">
          {answers.map((answer, index) => (
            <ResultAnswer
              answer={answer}
              index={index}
              key={answer.questionId}
            />
          ))}
        </ol>
      ) : (
        <p className={`${assessmentStyles.panel} ${styles.empty}`}>
          {canReview
            ? "This attempt only includes a score summary."
            : "Answer review is unavailable under this quiz’s review settings."}
        </p>
      )}
    </section>
  );
}

function ResultAnswer({
  answer,
  index,
}: {
  answer: AssessmentAttemptResultAnswer;
  index: number;
}) {
  const status =
    answer.isCorrect === true
      ? { label: "Correct", icon: Check, tone: "success" }
      : answer.isCorrect === false
        ? { label: "Incorrect", icon: X, tone: "danger" }
        : {
            label: answer.pointsEarned == null ? "Not graded" : "Scored",
            icon: Minus,
          };
  const StatusIcon = status.icon;

  return (
    <li className={`${assessmentStyles.panel} ${styles.answer}`}>
      <div className={styles.answerHeader}>
        <span>Question {index + 1}</span>
        <div>
          <span
            className={`${assessmentStyles.status} gap-1`}
            data-tone={status.tone}
          >
            <StatusIcon aria-hidden="true" size={14} /> {status.label}
          </span>
          {answer.pointsEarned != null && (
            <span className={styles.points}>
              {answer.pointsEarned} / {answer.points} pts
            </span>
          )}
        </div>
      </div>

      <h4 className={styles.question}>{answer.questionText}</h4>
      <dl
        className={styles.responses}
        data-has-correct={Boolean(answer.correctAnswer)}
      >
        <div>
          <dt>Your answer</dt>
          <dd>{answer.learnerAnswer || "No answer submitted."}</dd>
        </div>
        {answer.correctAnswer && (
          <div data-tone="success">
            <dt>Correct answer</dt>
            <dd>{answer.correctAnswer}</dd>
          </div>
        )}
      </dl>

      {answer.explanation && (
        <div className={styles.explanation}>
          <p>Explanation</p>
          <p>{answer.explanation}</p>
        </div>
      )}
    </li>
  );
}
