import assert from "node:assert/strict";
import test from "node:test";

import {
  planExactQuizFill,
  planQuizFill,
} from "../src/features/assessments/utils/quiz-test-fill.ts";

function choice(questionId, options) {
  return { questionId, type: "MULTIPLE_CHOICE", options, order: 0 };
}

const mixed = [
  choice("first", ["A incorrect", "B correct"]),
  { questionId: "boolean", type: "TRUE_FALSE", options: ["true", "false"] },
  choice("second", ["C correct", "D incorrect"]),
  choice("third", ["E CORRECT  ", "F"]),
  choice("fourth", ["G", "H correct"]),
];

test("alternates by displayed MCQ order and keeps the exact option text", () => {
  const { answers, skipped } = planQuizFill(mixed, "alternating");
  assert.deepEqual(answers, [
    { questionId: "first", answer: "B correct" },
    { questionId: "second", answer: "D incorrect" },
    { questionId: "third", answer: "E CORRECT  " },
    { questionId: "fourth", answer: "G" },
  ]);
  assert.equal(skipped, 0);
});

test("preserving existing answers does not shift the pattern", () => {
  const result = planQuizFill(mixed, "alternating", {
    first: "B correct",
    third: "F",
  });
  assert.deepEqual(
    result.answers.map((item) => item.answer),
    ["D incorrect", "G"],
  );
  assert.equal(result.skipped, 0);
});

test("skips ambiguous, missing or unusable choices without guessing", () => {
  const result = planQuizFill(
    [
      choice("missing", ["incorrect", "correct elsewhere"]),
      choice("ambiguous", ["X correct", "Y correct"]),
      choice("empty", null),
      choice("no wrong choice", ["A correct", "  "]),
      choice("valid", ["B correct", "C"]),
    ],
    "alternating",
  );
  assert.equal(result.skipped, 4);
  assert.deepEqual(result.answers, [
    { questionId: "valid", answer: "B correct" },
  ]);
});

test("random fill uses available options without needing markers", () => {
  const result = planQuizFill(
    [choice("a", ["North", "South", " "]), choice("b", []), ...mixed],
    "random",
    { first: "B correct" },
  );
  assert.equal(result.total, 6);
  assert.equal(result.skipped, 1);
  assert.deepEqual(
    result.answers.map((item) => item.questionId),
    ["a", "second", "third", "fourth"],
  );
  assert.ok(["North", "South"].includes(result.answers[0].answer));
});

test("spreads exactly eight correct answers across fifteen questions", () => {
  const questions = Array.from({ length: 15 }, (_, i) =>
    choice(String(i), ["A incorrect", "B correct"]),
  );
  const { answers } = planExactQuizFill(questions, 8);
  assert.equal(answers.length, 15);
  assert.equal(answers.filter((a) => a.answer === "B correct").length, 8);
  for (let i = 1; i < answers.length; i++) {
    assert.ok(
      answers[i - 1].answer === "B correct" ||
        answers[i].answer === "B correct",
    );
  }
});

test("supports zero and all correct, ignoring non-MCQs", () => {
  for (const target of [0, 4]) {
    const { answers } = planExactQuizFill(mixed, target);
    assert.equal(answers.length, 4);
    assert.equal(
      answers.filter((a) => /\bcorrect$/i.test(a.answer.trim())).length,
      target,
    );
  }
});

test("includes preserved answers in the total and rejects impossible targets", () => {
  const kept = { first: "B correct", second: "D incorrect" };
  const { answers } = planExactQuizFill(mixed, 2, kept);
  assert.deepEqual(
    answers.map((a) => a.questionId),
    ["third", "fourth"],
  );
  assert.equal(
    answers.filter((a) => /\bcorrect$/i.test(a.answer.trim())).length,
    1,
  );
  for (const target of [0, 4]) {
    const result = planExactQuizFill(mixed, target, kept);
    assert.match(result.error, /1 to 3 correct/);
    assert.equal(result.answers, undefined);
  }
});

test("invalid targets and ambiguous options never cause partial fills", () => {
  for (const target of [-1, 5, 1.5, NaN]) {
    assert.match(planExactQuizFill(mixed, target).error, /whole number/);
  }
  for (const options of [
    [],
    ["A", "B"],
    ["A correct", "B correct"],
    ["A correct"],
  ]) {
    const result = planExactQuizFill([...mixed, choice("bad", options)], 3);
    assert.match(result.error, /No answers changed/);
    assert.equal(result.answers, undefined);
  }
});
