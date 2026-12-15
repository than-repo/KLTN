export function isLessonComplete<TSkill>(
  linkedSkills: readonly TSkill[],
  hasExplicitCompletion: boolean,
  hasAttainedSkill: (skill: TSkill) => boolean,
): boolean {
  return linkedSkills.length
    ? linkedSkills.every(hasAttainedSkill)
    : hasExplicitCompletion;
}

export function summarizeLessonProgress(
  lessons: readonly {
    id: string;
    isComplete: boolean;
  }[],
) {
  const completedLessonIds = lessons
    .filter(({ isComplete }) => isComplete)
    .map(({ id }) => id);
  const totalLessons = lessons.length;
  const completedLessons = completedLessonIds.length;
  return {
    totalLessons,
    completedLessons,
    completedLessonIds,
    progressPercentage: totalLessons
      ? (completedLessons * 100) / totalLessons
      : 0,
  };
}
