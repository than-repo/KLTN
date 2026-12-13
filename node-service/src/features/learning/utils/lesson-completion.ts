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
    skills: readonly { attained: boolean }[];
    completedAt: Date | null;
  }[],
) {
  const completedLessonIds = lessons
    .filter(({ skills, completedAt }) =>
      isLessonComplete(
        skills,
        completedAt !== null,
        ({ attained }) => attained,
      ),
    )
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
