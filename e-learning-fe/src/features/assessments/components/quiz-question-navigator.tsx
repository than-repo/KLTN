import { Check } from "lucide-react";

import type { ActiveAttemptQuestion } from "../types/assessment";

type QuizQuestionNavigatorProps = {
  answeredQuestionIds: ReadonlySet<string>;
  questions: readonly ActiveAttemptQuestion[];
};

export function QuizQuestionNavigator({
  answeredQuestionIds,
  questions,
}: QuizQuestionNavigatorProps) {
  return (
    <nav
      aria-labelledby="quiz-question-navigator-title"
      className="scroll-mt-28 rounded-xl border border-border bg-card p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:sticky lg:top-28 lg:col-start-2 lg:row-start-2 lg:self-start"
      id="quiz-question-navigator"
      tabIndex={-1}
    >
      <h2 className="text-sm font-semibold" id="quiz-question-navigator-title">
        Question navigator
      </h2>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Check aria-hidden="true" className="text-success" size={14} />
          Answered
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm border border-dashed border-current"
          />
          Unanswered
        </span>
      </div>
      <ul className="mt-2 grid max-h-[min(50dvh,24rem)] list-none grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 overflow-y-auto p-1">
        {questions.map(({ questionId, order }) => {
          const isAnswered = answeredQuestionIds.has(questionId);
          const number = order + 1;

          return (
            <li key={questionId}>
              <a
                aria-label={`Question ${number}, ${isAnswered ? "answered" : "unanswered"}`}
                className={`flex min-h-11 items-center justify-center gap-0.5 rounded-md border text-sm font-semibold tabular-nums transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isAnswered
                    ? "border-success/40 bg-success/10 text-foreground"
                    : "border-dashed border-border bg-background text-muted-foreground"
                }`}
                href={`#question-${questionId}`}
              >
                {number}
                {isAnswered && (
                  <Check
                    aria-hidden="true"
                    className="text-success"
                    size={13}
                  />
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
