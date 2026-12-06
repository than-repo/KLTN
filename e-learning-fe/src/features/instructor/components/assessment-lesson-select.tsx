import type { Section } from "../types/instructor-course";

type AssessmentLessonSelectProps = {
  id: string;
  sections: Section[];
  value: string;
  onChange: (lessonId: string) => void;
  loading: boolean;
  disabled?: boolean;
};

export function AssessmentLessonSelect({
  id,
  sections,
  value,
  onChange,
  loading,
  disabled,
}: AssessmentLessonSelectProps) {
  const groups = [...sections]
    .sort((a, b) => a.sectionIndex - b.sectionIndex)
    .map((section) => ({
      id: section.id,
      title: section.title,
      lessons: (section.lessons ?? [])
        .filter((lesson) => lesson.isActive)
        .sort((a, b) => a.lessonIndex - b.lessonIndex),
    }))
    .filter((section) => section.lessons.length > 0);
  const selectedLessonIsListed = groups.some((section) =>
    section.lessons.some((lesson) => lesson.id === value),
  );
  const hintId = `${id}-hint`;

  return (
    <div className="min-w-0">
      <label className="text-sm font-medium" htmlFor={id}>
        Position after lesson (optional)
      </label>
      <select
        aria-busy={loading}
        aria-describedby={hintId}
        className="mt-2 min-h-11 w-full rounded-md border border-border bg-background px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-focus/20 disabled:bg-muted disabled:text-muted-foreground"
        disabled={disabled || loading}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">At the start of the course</option>
        {value && !selectedLessonIsListed ? (
          <option disabled value={value}>
            {loading ? "Loading selected lesson…" : "Current lesson unavailable"}
          </option>
        ) : null}
        {groups.map((section, sectionIndex) => (
          <optgroup
            key={section.id}
            label={`Section ${sectionIndex + 1} · ${section.title}`}
          >
            {section.lessons.map((lesson, lessonIndex) => (
              <option key={lesson.id} value={lesson.id}>
                {`${sectionIndex + 1}.${lessonIndex + 1} · ${lesson.title}`}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="mt-1 text-xs text-muted-foreground" id={hintId}>
        The assessment appears after the selected lesson.
      </p>
    </div>
  );
}
