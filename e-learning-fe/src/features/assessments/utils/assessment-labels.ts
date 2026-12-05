import { formatEnumLabel } from "@/lib/format-enum-label";

const questionTypeLabels = new Map([
  ["MULTIPLE_CHOICE", "Multiple choice"],
  ["TRUE_FALSE", "True / False"],
  ["FILL_IN_THE_BLANK", "Fill in the blank"],
  ["PROJECT", "Project"],
]);

export function formatQuestionType(type: string) {
  return questionTypeLabels.get(type) ?? formatEnumLabel(type);
}
