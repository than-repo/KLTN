export function getDisplayedCourseProgress(percentage: number): number {
  return percentage >= 100
    ? 100
    : Math.max(0, Math.min(99, Math.round(percentage)));
}
