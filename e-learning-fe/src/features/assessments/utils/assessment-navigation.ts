export const NEW_ATTEMPT_ID = "new";

export function getAttemptHref(
  courseSlug: string,
  assessmentId: string,
  attemptId = NEW_ATTEMPT_ID,
) {
  return `/courses/${encodeURIComponent(courseSlug)}/learn/assessments/${encodeURIComponent(assessmentId)}/attempts/${encodeURIComponent(attemptId)}`;
}
