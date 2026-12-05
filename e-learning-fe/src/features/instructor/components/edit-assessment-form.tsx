"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { formatEnumLabel } from "@/lib/format-enum-label";
import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";

import {
  getInstructorAssessmentDetail,
  publishInstructorAssessment,
  updateInstructorAssessment,
  updatePublishedInstructorAssessment,
  updateInstructorAssessmentBlueprint,
} from "../api/instructor-assessment-api";
import { getInstructorCourseSections } from "../api/instructor-course-api";
import { getInstructorCourseLessons } from "../api/instructor-lesson-api";
import type {
  AssessmentReviewContent,
  AssessmentReviewTiming,
  AssessmentType,
  DetailedAssessment,
} from "../types/instructor-assessment";
import type { Section } from "../types/instructor-course";
import {
  toDatetimeLocalValue,
  toIsoOrNull,
} from "../utils/assessment-datetime";
import { getErrorMessage } from "../utils/instructor-format";
import { InstructorModal } from "./instructor-modal";

const fieldClasses =
  "mt-2 min-h-11 w-full rounded-md border border-border bg-background px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-focus/20 disabled:bg-muted disabled:text-muted-foreground";

type AssessmentFormPayload = {
  availableFrom?: string;
  availableUntil?: string;
  afterLessonId?: string;
  description?: string;
  isActive?: boolean;
  maxAttempts?: number | null;
  order?: number;
  passingScore?: number | null;
  reviewContent?: AssessmentReviewContent;
  reviewTiming?: AssessmentReviewTiming;
  timeLimitMinutes?: number | null;
  title?: string;
  type?: AssessmentType;
};

const reviewTimingOptions: { label: string; value: AssessmentReviewTiming }[] =
  [
    { label: "Never", value: "NEVER" },
    { label: "After submit", value: "AFTER_SUBMIT" },
    { label: "After graded", value: "AFTER_GRADED" },
    { label: "After assessment closed", value: "AFTER_ASSESSMENT_CLOSED" },
    { label: "Manual", value: "MANUAL" },
  ];

const reviewContentOptions: {
  label: string;
  value: AssessmentReviewContent;
}[] = [
  { label: "Score only", value: "SCORE_ONLY" },
  { label: "Score and answers", value: "SCORE_AND_ANSWERS" },
  { label: "Full review", value: "FULL_REVIEW" },
];

type EditAssessmentFormProps = {
  assessmentId: string;
  courseId: string;
};

export function EditAssessmentForm({
  assessmentId,
  courseId,
}: EditAssessmentFormProps) {
  const router = useRouter();
  const { accessToken, status } = useAuth();

  const [assessment, setAssessment] = useState<DetailedAssessment | null>(null);
  const [form, setForm] = useState<AssessmentFormPayload>({});
  const [initialForm, setInitialForm] = useState<AssessmentFormPayload>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [errorModalMessage, setErrorModalMessage] = useState<string | null>(
    null,
  );
  const [successModal, setSuccessModal] = useState<{
    message: string;
    redirectTo?: string;
  } | null>(null);

  // Lesson selection state
  const [sections, setSections] = useState<Section[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);

  const isPublished = assessment?.status === "PUBLISHED";
  const isQuiz = assessment?.type === "QUIZ";

  // Blueprint state (only for quiz assessments)
  const [blueprintForm, setBlueprintForm] = useState<{
    easyQuestionCount: number;
    mediumQuestionCount: number;
    hardQuestionCount: number;
  }>({
    easyQuestionCount: assessment?.easyQuestionCount ?? 0,
    mediumQuestionCount: assessment?.mediumQuestionCount ?? 0,
    hardQuestionCount: assessment?.hardQuestionCount ?? 0,
  });
  const [savingBlueprint, setSavingBlueprint] = useState(false);
  const [blueprintError, setBlueprintError] = useState<string | null>(null);
  const [blueprintSuccess, setBlueprintSuccess] = useState<string | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initialForm),
    [form, initialForm],
  );

  const blueprintTotal = blueprintForm.easyQuestionCount + blueprintForm.mediumQuestionCount + blueprintForm.hardQuestionCount;

  function showError(message: string) {
    setSuccessModal(null);
    setErrorModalMessage(message);
  }

  function showSuccess(message: string, redirectTo?: string) {
    setErrorModalMessage(null);
    setSuccessModal({ message, redirectTo });
  }

  function closeSuccessModal() {
    const redirectTo = successModal?.redirectTo;

    setSuccessModal(null);

    if (redirectTo) {
      router.push(redirectTo);
    }
  }

  async function loadAssessment(token: string) {
    try {
      const data = await getInstructorAssessmentDetail(
        courseId,
        assessmentId,
        token,
      );

      setErrorModalMessage(null);

      const dataLike = data as DetailedAssessment;

      const nextForm: AssessmentFormPayload = {
        availableFrom: toDatetimeLocalValue(data.availableFrom),
        availableUntil: toDatetimeLocalValue(data.availableUntil),
        afterLessonId: data.afterLessonId || "",
        description: data.description || "",
        isActive: data.isActive,
        maxAttempts: data.maxAttempts ?? undefined,
        order: data.order,
        passingScore: data.passingScore ?? undefined,
        reviewContent:
          dataLike.reviewContent ??
          dataLike.assessmentReviewContent ??
          "SCORE_ONLY",
        reviewTiming:
          dataLike.reviewTiming ??
          dataLike.assessmentReviewTiming ??
          "AFTER_GRADED",
        timeLimitMinutes: data.timeLimitMinutes ?? undefined,
        title: data.title,
        type: data.type,
      };

      // Initialize blueprint form with assessment data
      setBlueprintForm({
        easyQuestionCount: data.easyQuestionCount ?? 0,
        mediumQuestionCount: data.mediumQuestionCount ?? 0,
        hardQuestionCount: data.hardQuestionCount ?? 0,
      });

      setAssessment(data);
      setForm(nextForm);
      setInitialForm(nextForm);
    } catch (loadError) {
      showError(getErrorMessage(loadError, "Could not load assessment."));
    } finally {
      setLoading(false);
    }
  }

  async function loadLessons() {
    if (!accessToken) return;

    try {
      setLoadingLessons(true);
      const sectionList = await getInstructorCourseSections(
        courseId,
        { includeDeleted: false, isActive: true, limit: 100 },
        accessToken,
      );

      // Fetch lessons for each section in parallel
      const sectionsWithLessons = await Promise.all(
        sectionList.map(async (section) => {
          try {
            const lessons = await getInstructorCourseLessons(
              courseId,
              section.id,
              { limit: 100, sortDirection: "asc", sortField: "lessonIndex" },
              accessToken,
            );
            return { ...section, lessons };
          } catch {
            return { ...section, lessons: section.lessons ?? [] };
          }
        }),
      );

      setSections(sectionsWithLessons);
    } catch (loadError) {
      console.warn("Could not load lessons:", loadError);
    } finally {
      setLoadingLessons(false);
    }
  }

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- loader manages its own async loading state
    void loadAssessment(accessToken);
    void loadLessons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, assessmentId, courseId, status]);

  function update<K extends keyof AssessmentFormPayload>(
    key: K,
    value: AssessmentFormPayload[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleCancel() {
    if (isDirty) {
      setShowCancelModal(true);
      return;
    }

    router.back();
  }

  function discardChanges() {
    setShowCancelModal(false);
    router.back();
  }

  async function handlePublish() {
    if (!assessment || assessment.status === "PUBLISHED" || !accessToken)
      return;

    try {
      setPublishing(true);
      setErrorModalMessage(null);

      await publishInstructorAssessment(courseId, assessmentId, accessToken);
      await loadAssessment(accessToken);

      showSuccess("Assessment published successfully.");
    } catch (publishError) {
      showError(getErrorMessage(publishError, "Could not publish assessment."));
    } finally {
      setPublishing(false);
    }
  }

  function updateBlueprint<K extends keyof typeof blueprintForm>(
    key: K,
    value: (typeof blueprintForm)[K],
  ) {
    setBlueprintForm((prev) => ({ ...prev, [key]: value }));
    setBlueprintError(null);
    setBlueprintSuccess(null);
  }

  async function handleBlueprintSubmit(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (!accessToken) {
      setBlueprintError("Your session is not ready. Please sign in again.");
      return;
    }

    if (blueprintTotal === 0) {
      setBlueprintError("A quiz blueprint must include at least one question.");
      return;
    }

    try {
      setSavingBlueprint(true);
      setBlueprintError(null);

      await updateInstructorAssessmentBlueprint(
        courseId,
        assessmentId,
        blueprintForm,
        accessToken,
      );

      // Update the assessment data with new blueprint values
      await loadAssessment(accessToken);

      setBlueprintSuccess(
        `Blueprint updated: ${blueprintForm.easyQuestionCount} Easy, ${blueprintForm.mediumQuestionCount} Medium, ${blueprintForm.hardQuestionCount} Hard`,
      );
    } catch (saveError) {
      setBlueprintError(getErrorMessage(saveError, "Could not save blueprint."));
    } finally {
      setSavingBlueprint(false);
    }
  }

  function getLessonOptions() {
    const lessonOptions: {
      value: string;
      label: string;
      sectionTitle?: string;
    }[] = [
      { value: "", label: "No lesson (assessment appears at course start)" },
    ];

    for (const section of sections) {
      if (section.lessons && section.lessons.length > 0) {
        for (const lesson of section.lessons) {
          if (lesson.isActive) {
            lessonOptions.push({
              value: lesson.id,
              label: `${lesson.title} (Lesson ${lesson.lessonIndex})`,
              sectionTitle: section.title,
            });
          }
        }
      }
    }

    return lessonOptions;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken) {
      showError("Your session is not ready. Please sign in again.");
      return;
    }

    try {
      setSaving(true);
      setErrorModalMessage(null);

      if (isPublished) {
        const publishedPayload = {
          assessmentReviewContent: form.reviewContent ?? "SCORE_ONLY",
          assessmentReviewTiming: form.reviewTiming ?? "AFTER_GRADED",
          availableFrom: toIsoOrNull(form.availableFrom) ?? undefined,
          availableUntil: toIsoOrNull(form.availableUntil) ?? undefined,
          isActive: form.isActive,
          maxAttempts:
            form.maxAttempts === null || form.maxAttempts === undefined
              ? undefined
              : Number(form.maxAttempts),
          timeLimitMinutes:
            form.type === "QUIZ"
              ? Number(form.timeLimitMinutes || 0) || undefined
              : undefined,
        };

        await updatePublishedInstructorAssessment(
          courseId,
          assessmentId,
          publishedPayload,
          accessToken,
        );

        setInitialForm({ ...form, ...publishedPayload });
      } else {
        const draftPayload = {
          availableFrom: toIsoOrNull(form.availableFrom),
          availableUntil: toIsoOrNull(form.availableUntil),
          afterLesson: form.afterLessonId || null,
          description: form.description ?? "",
          isActive: form.isActive,
          maxAttempts:
            form.maxAttempts === null || form.maxAttempts === undefined
              ? undefined
              : Number(form.maxAttempts),
          order: form.order,
          passingScore:
            form.passingScore === null || form.passingScore === undefined
              ? undefined
              : Number(form.passingScore),
          timeLimitMinutes:
            form.type === "QUIZ"
              ? Number(form.timeLimitMinutes || 0) || undefined
              : undefined,
          title: form.title,
          type: form.type,
        };

        await updateInstructorAssessment(
          courseId,
          assessmentId,
          draftPayload,
          accessToken,
        );

        setInitialForm(form);
      }

      showSuccess(
        "Assessment updated successfully.",
        `/instructor/courses/${courseId}/assessments`,
      );
    } catch (saveError) {
      showError(getErrorMessage(saveError, "Could not save assessment."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="h-6 w-1/3 rounded-md bg-muted" />
        <div className="mt-4 h-64 w-full rounded-md bg-muted" />
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="rounded-lg border border-danger/40 bg-danger/5 p-6 text-sm text-danger">
        Assessment not found.{" "}
        <Link
          className="font-semibold underline"
          href={`/instructor/courses/${courseId}/assessments`}
        >
          Back to assessments
        </Link>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <div className="rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold">Edit assessment</h2>
            <Badge variant={isPublished ? "action" : "neutral"}>
              {formatEnumLabel(assessment.status || "DRAFT")}
            </Badge>
          </div>

          {!isPublished ? (
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-success/50 bg-card px-5 text-sm font-semibold text-success transition-colors hover:bg-success/10 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={publishing}
              onClick={handlePublish}
              type="button"
            >
              {publishing ? "Publishing..." : "Publish assessment"}
            </button>
          ) : null}
        </div>

        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {isPublished
            ? "This assessment is published. Only availability, attempts, time limit and review settings can be changed."
            : "Update the assessment details before publishing it."}
        </p>

        <form className="mt-6 grid gap-5" onSubmit={handleSubmit}>
          <div>
            <label className="text-sm font-medium" htmlFor="edit-a-title">
              Title
            </label>
            <input
              className={fieldClasses}
              disabled={isPublished}
              id="edit-a-title"
              onChange={(event) => update("title", event.target.value)}
              required
              value={form.title ?? ""}
            />
          </div>

          <div>
            <label className="text-sm font-medium" htmlFor="edit-a-desc">
              Description
            </label>
            <textarea
              className={fieldClasses}
              disabled={isPublished}
              id="edit-a-desc"
              onChange={(event) => update("description", event.target.value)}
              rows={4}
              value={form.description ?? ""}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                className="text-sm font-medium"
                htmlFor="edit-a-after-lesson"
              >
                Position after lesson (optional)
              </label>
              <select
                className={fieldClasses}
                disabled={isPublished || loadingLessons}
                id="edit-a-after-lesson"
                onChange={(event) =>
                  update("afterLessonId", event.target.value)
                }
                value={form.afterLessonId ?? ""}
              >
                <option value="">
                  No lesson (assessment appears at course start)
                </option>
                {(() => {
                  const lessonOptions = getLessonOptions();
                  const sectionsMap = new Map<string, typeof lessonOptions>();
                  for (const opt of lessonOptions) {
                    const sectionTitle = opt.sectionTitle ?? "Other";
                    if (!sectionsMap.has(sectionTitle)) {
                      sectionsMap.set(sectionTitle, []);
                    }
                    sectionsMap.get(sectionTitle)!.push(opt);
                  }
                  return Array.from(sectionsMap.entries()).map(
                    ([sectionTitle, lessons]) => (
                      <optgroup key={sectionTitle} label={sectionTitle}>
                        {lessons.map((lesson) => (
                          <option key={lesson.value} value={lesson.value}>
                            {lesson.label}
                          </option>
                        ))}
                      </optgroup>
                    ),
                  );
                })()}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                The assessment will appear after the selected lesson in the
                course curriculum. Leave empty to place at the start of the
                course.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium" htmlFor="edit-a-pass">
                Passing score (%)
              </label>
              <input
                className={fieldClasses}
                disabled={isPublished}
                id="edit-a-pass"
                max={100}
                min={0}
                onChange={(event) =>
                  update(
                    "passingScore",
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                  )
                }
                type="number"
                value={form.passingScore ?? ""}
              />
            </div>

            <div>
              <label className="text-sm font-medium" htmlFor="edit-a-attempts">
                Max attempts
              </label>
              <input
                className={fieldClasses}
                id="edit-a-attempts"
                max={101}
                min={1}
                onChange={(event) =>
                  update(
                    "maxAttempts",
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                  )
                }
                type="number"
                value={form.maxAttempts ?? ""}
              />
            </div>

            <div>
              <label className="text-sm font-medium" htmlFor="edit-a-time">
                Time limit minutes
              </label>
              <input
                className={fieldClasses}
                id="edit-a-time"
                max={60}
                min={1}
                onChange={(event) =>
                  update(
                    "timeLimitMinutes",
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                  )
                }
                type="number"
                value={form.timeLimitMinutes ?? ""}
              />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="text-sm font-medium" htmlFor="edit-a-from">
                Available from
              </label>
              <input
                className={fieldClasses}
                id="edit-a-from"
                onChange={(event) =>
                  update("availableFrom", event.target.value)
                }
                type="datetime-local"
                value={form.availableFrom ?? ""}
              />
            </div>

            <div>
              <label className="text-sm font-medium" htmlFor="edit-a-until">
                Available until
              </label>
              <input
                className={fieldClasses}
                id="edit-a-until"
                onChange={(event) =>
                  update("availableUntil", event.target.value)
                }
                type="datetime-local"
                value={form.availableUntil ?? ""}
              />
            </div>
          </div>

          {/* Blueprint Settings - Only for Quiz assessments in DRAFT status */}
          {!isPublished && isQuiz && (
            <div className="rounded-lg border border-border bg-surface-pearl p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold">Quiz Blueprint Settings</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Define the target number of questions per difficulty level for quiz generation.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SkillDifficultyBadge difficulty="EASY">Easy: {blueprintForm.easyQuestionCount}</SkillDifficultyBadge>
                  <SkillDifficultyBadge difficulty="MEDIUM">Medium: {blueprintForm.mediumQuestionCount}</SkillDifficultyBadge>
                  <SkillDifficultyBadge difficulty="HARD">Hard: {blueprintForm.hardQuestionCount}</SkillDifficultyBadge>
                  <Badge variant="action">Total: {blueprintTotal}</Badge>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3" id="blueprint-fields">
                <div>
                  <label className="text-sm font-medium" htmlFor="blueprint-easy">
                    Easy questions
                  </label>
                  <input
                    className={fieldClasses}
                    id="blueprint-easy"
                    min={0}
                    max={100}
                    onChange={(event) =>
                      updateBlueprint("easyQuestionCount", Number(event.target.value) || 0)
                    }
                    type="number"
                    value={blueprintForm.easyQuestionCount}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium" htmlFor="blueprint-medium">
                    Medium questions
                  </label>
                  <input
                    className={fieldClasses}
                    id="blueprint-medium"
                    min={0}
                    max={100}
                    onChange={(event) =>
                      updateBlueprint("mediumQuestionCount", Number(event.target.value) || 0)
                    }
                    type="number"
                    value={blueprintForm.mediumQuestionCount}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium" htmlFor="blueprint-hard">
                    Hard questions
                  </label>
                  <input
                    className={fieldClasses}
                    id="blueprint-hard"
                    min={0}
                    max={100}
                    onChange={(event) =>
                      updateBlueprint("hardQuestionCount", Number(event.target.value) || 0)
                    }
                    type="number"
                    value={blueprintForm.hardQuestionCount}
                  />
                </div>
              </div>

              {(blueprintError || blueprintSuccess) && (
                <p
                  className={`mt-3 text-sm ${
                    blueprintError
                      ? "text-danger"
                      : "text-success"
                  }`}
                  role={blueprintError ? "alert" : "status"}
                >
                  {blueprintError || blueprintSuccess}
                </p>
              )}

              <div className="mt-4 flex justify-end">
                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={savingBlueprint || blueprintTotal === 0}
                  type="button"
                  onClick={handleBlueprintSubmit}
                >
                  {savingBlueprint ? "Saving..." : "Save Blueprint"}
                </button>
              </div>
            </div>
          )}

          {isPublished ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  className="text-sm font-medium"
                  htmlFor="edit-a-review-timing"
                >
                  Review timing
                </label>
                <select
                  className={fieldClasses}
                  id="edit-a-review-timing"
                  onChange={(event) =>
                    update(
                      "reviewTiming",
                      event.target.value as AssessmentReviewTiming,
                    )
                  }
                  value={form.reviewTiming ?? "AFTER_GRADED"}
                >
                  {reviewTimingOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="text-sm font-medium"
                  htmlFor="edit-a-review-content"
                >
                  Review content
                </label>
                <select
                  className={fieldClasses}
                  aria-describedby="edit-a-review-content-help"
                  id="edit-a-review-content"
                  onChange={(event) =>
                    update(
                      "reviewContent",
                      event.target.value as AssessmentReviewContent,
                    )
                  }
                  value={form.reviewContent ?? "SCORE_ONLY"}
                >
                  {reviewContentOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p
                  className="mt-1 text-sm text-muted-foreground"
                  id="edit-a-review-content-help"
                >
                  Full review shows submitted answers, correct answers, and any
                  explanations added to the questions.
                </p>
              </div>
            </div>
          ) : null}

          <label className="flex items-center gap-2 text-sm">
            <input
              checked={form.isActive ?? true}
              onChange={(event) => update("isActive", event.target.checked)}
              type="checkbox"
            />
            Active (visible to learners)
          </label>

          <div className="flex justify-end gap-2 border-t border-border pt-5">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-6 text-base font-semibold transition-colors hover:bg-muted"
              onClick={handleCancel}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-primary px-6 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary-focus disabled:cursor-not-allowed disabled:opacity-60"
              disabled={saving}
              type="submit"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
      <InstructorModal
        onClose={() => setShowCancelModal(false)}
        open={showCancelModal}
        title="Discard changes?"
      >
        <p>
          You have unsaved changes. If you leave this page now, they will be
          lost.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-5 text-sm font-semibold"
            onClick={() => setShowCancelModal(false)}
            type="button"
          >
            Keep editing
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-danger bg-danger px-5 text-sm font-semibold text-danger-foreground"
            onClick={discardChanges}
            type="button"
          >
            Discard
          </button>
        </div>
      </InstructorModal>

      <InstructorModal
        onClose={() => setErrorModalMessage(null)}
        open={errorModalMessage !== null}
        title="Something went wrong"
      >
        <p className="whitespace-pre-wrap text-danger">{errorModalMessage}</p>
      </InstructorModal>

      <InstructorModal
        onClose={closeSuccessModal}
        open={successModal !== null}
        title="Success"
      >
        <p className="whitespace-pre-wrap text-success">
          {successModal?.message}
        </p>
      </InstructorModal>
    </div>
  );
}
