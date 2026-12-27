import type { ActiveAttemptQuestion } from "../types/assessment";

export type FillMode = "random" | "alternating";

function pickRandom(options: string[]): string | undefined {
  if (options.length === 0) return undefined;
  return options[Math.floor(Math.random() * options.length)];
}

function markedAnswer(options: string[]) {
  const marked = options.filter((option) =>
    /\bcorrect$/i.test(option.trimEnd()),
  );
  return marked.length === 1 ? marked[0] : undefined;
}

function pickAlternating(options: string[], index: number) {
  const correct = markedAnswer(options);
  if (!correct || index % 2 === 0) return correct;
  return pickRandom(options.filter((option) => option !== correct));
}

export function planQuizFill(
  questions: readonly ActiveAttemptQuestion[],
  mode: FillMode,
  keepAnswers?: Readonly<Record<string, string>>,
) {
  const answers: { questionId: string; answer: string }[] = [];
  let skipped = 0;
  const choices = questions.filter((q) => q.type === "MULTIPLE_CHOICE");

  // Anchor the pattern to the displayed MCQ order, even on a resumed attempt.
  choices.forEach(({ questionId, options }, index) => {
    if (keepAnswers?.[questionId]?.trim()) return;

    const values = options?.filter((option) => option.trim()) ?? [];
    const answer =
      mode === "random" ? pickRandom(values) : pickAlternating(values, index);
    if (answer === undefined) {
      skipped++;
      return;
    }
    answers.push({ questionId, answer });
  });

  return { answers, skipped, total: choices.length };
}

type ExactFillPlan =
  | { answers: { questionId: string; answer: string }[] }
  | { error: string };

export function planExactQuizFill(
  questions: readonly ActiveAttemptQuestion[],
  target: number,
  keepAnswers?: Readonly<Record<string, string>>,
): ExactFillPlan {
  const choices = questions.filter((q) => q.type === "MULTIPLE_CHOICE");
  if (!Number.isInteger(target) || target < 0 || target > choices.length) {
    return { error: `Enter a whole number from 0 to ${choices.length}.` };
  }

  let keptCorrect = 0;
  const pending: { questionId: string; correct: string; wrong: string }[] = [];
  for (const { questionId, options, order } of choices) {
    const values = options?.filter((option) => option.trim()) ?? [];
    const correct = markedAnswer(values);
    if (!correct) {
      return {
        error: `Question ${order + 1} needs exactly one option ending in “correct”. No answers changed.`,
      };
    }
    const kept = keepAnswers?.[questionId]?.trim();
    if (kept) {
      if (kept === correct.trim()) keptCorrect++;
      continue;
    }
    const wrong = pickRandom(values.filter((option) => option !== correct));
    if (!wrong) {
      return {
        error: `Question ${order + 1} has no incorrect option. No answers changed.`,
      };
    }
    pending.push({ questionId, correct, wrong });
  }

  const needed = target - keptCorrect;
  if (needed < 0 || needed > pending.length) {
    return {
      error: `Keeping existing answers allows ${keptCorrect} to ${keptCorrect + pending.length} correct. Change the target or enable “Replace existing answers”.`,
    };
  }

  // A random starting offset varies the positions while spacing out exactly
  // the requested number of correct answers over the remaining questions.
  let offset = Math.floor(Math.random() * pending.length);
  const answers = pending.map(({ questionId, correct, wrong }) => {
    offset += needed;
    const useCorrect = offset >= pending.length;
    if (useCorrect) offset -= pending.length;
    return { questionId, answer: useCorrect ? correct : wrong };
  });
  return { answers };
}
