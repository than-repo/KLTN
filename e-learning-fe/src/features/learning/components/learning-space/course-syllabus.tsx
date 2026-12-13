import type { ReactNode } from "react";

import styles from "../learning-workspace.module.css";

const modes = [
  { value: "adaptive", label: "Adaptive path" },
  { value: "full", label: "Full syllabus" },
] as const;

export type SyllabusMode = (typeof modes)[number]["value"];

export function CourseSyllabus({
  children,
  mode,
  onModeChange,
}: {
  children: ReactNode;
  mode: SyllabusMode;
  onModeChange: (mode: SyllabusMode) => void;
}) {
  return (
    <div className={styles.syllabusPanel}>
      <div
        aria-label="Syllabus view"
        className={styles.syllabusModes}
        role="group"
      >
        {modes.map(({ value, label }) => (
          <button
            aria-pressed={mode === value}
            key={value}
            onClick={() => onModeChange(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
