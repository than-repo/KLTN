import { FlaskConical } from "lucide-react";
import { useState } from "react";

import type { ActiveAttemptQuestion } from "../types/assessment";
import {
  planExactQuizFill,
  planQuizFill,
  type FillMode,
} from "../utils/quiz-test-fill";

const buttonStyle =
  "min-h-10 rounded-full border border-primary/40 px-4 font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50";

type QuizTestFillProps = {
  questions: ActiveAttemptQuestion[];
  currentAnswers: Readonly<Record<string, string>>;
  onAnswer: (id: string, answer: string) => void;
};

export function QuizTestFill({
  questions,
  currentAnswers,
  onAnswer,
}: QuizTestFillProps) {
  const [replace, setReplace] = useState(false);
  const [target, setTarget] = useState("");
  const [notice, setNotice] = useState("");
  const choices = questions.filter((q) => q.type === "MULTIPLE_CHOICE");
  if (!choices.length) return null;

  const keepAnswers = replace ? undefined : currentAnswers;
  const canFill = choices.some((q) => !keepAnswers?.[q.questionId]?.trim());

  function fillExact() {
    const count = target === "" ? NaN : Number(target);
    const plan = planExactQuizFill(questions, count, keepAnswers);
    if ("error" in plan) {
      setNotice(plan.error);
      return;
    }
    for (const { questionId, answer } of plan.answers) {
      onAnswer(questionId, answer);
    }
    setNotice(
      `Filled to ${count} correct and ${choices.length - count} wrong across all multiple-choice questions. Review before submitting.`,
    );
  }

  function fill(mode: FillMode) {
    const { answers, skipped, total } = planQuizFill(
      questions,
      mode,
      keepAnswers,
    );
    for (const { questionId, answer } of answers) {
      onAnswer(questionId, answer);
    }
    const summary = `Filled ${answers.length} of ${total} multiple-choice questions.`;
    const reason =
      mode === "alternating"
        ? "Each needs exactly one option ending in “correct” and a valid choice for its turn."
        : "No options available.";
    setNotice(
      skipped
        ? `${summary} Skipped ${skipped}. ${reason}`
        : `${summary} Review before submitting.`,
    );
  }

  return (
    <section
      aria-label="Quiz test tools"
      className="mb-4 rounded-xl border border-border bg-card px-4 py-3 text-sm"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="mr-auto flex items-center gap-2 font-semibold">
          <FlaskConical aria-hidden="true" size={17} className="text-primary" />
          Quick fill
          <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
            Dev only
          </span>
        </h2>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={replace}
            onChange={(event) => {
              setReplace(event.target.checked);
              setNotice("");
            }}
          />
          Replace existing answers
        </label>
        {(["random", "alternating"] as const).map((mode) => (
          <button
            key={mode}
            className={buttonStyle}
            disabled={!canFill}
            onClick={() => fill(mode)}
            type="button"
          >
            {mode === "random" ? "Fill randomly" : "Alternate correct / wrong"}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <label className="flex items-center gap-2 font-medium">
          Correct answers
          <input
            type="number"
            className="min-h-10 w-20 rounded-lg border border-border bg-background px-2 text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            min={0}
            max={choices.length}
            step={1}
            placeholder="0"
            value={target}
            onChange={(event) => {
              setTarget(event.target.value);
              setNotice("");
            }}
          />
          <span className="text-muted-foreground">of {choices.length}</span>
        </label>
        <button
          className={buttonStyle}
          disabled={!canFill || target === ""}
          onClick={fillExact}
          type="button"
        >
          Fill to target
        </button>
        <span className="text-xs text-muted-foreground">
          Includes existing answers unless replaced.
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">
        {notice ||
          "Multiple choice only. Alternating starts with the option ending in “correct”. Answers autosave without submitting."}
      </p>
    </section>
  );
}
