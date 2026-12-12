"use client";

import { ArrowLeft, Check, List, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { LearnerAssessmentEntry } from "@/features/assessments/components/learner-assessment-entry";
import { useLearnerCourseAssessments } from "@/features/assessments/hooks/use-learner-course-assessments";
import { CourseCurriculumOutline } from "@/features/courses/components/course-curriculum-outline";
import { ApiError } from "@/lib/api/client";

import {
  getAdaptiveAttemptPath,
  getAdaptiveLearningPath,
} from "../api/adaptive-learning-api";
import { getLearningLessonDetail } from "../api/learning-course-api";
import {
  finishLearningLesson,
  getLearningCourseProgress,
  getLearningLessonProgress,
  recordLessonVisit,
} from "../api/learning-progress-api";
import type {
  AdaptiveLearningPath,
  AdaptivePathLesson,
  LearningAssessment,
  LearningCourseOverview,
  LearningCourseProgress,
  LearningLessonDetail,
  LearningLessonProgress,
} from "../types/learning-course";
import { pickPrimaryFile } from "../utils/learning-course";
import { getYoutubeEmbedUrl } from "../utils/media-url";
import { AdaptiveLearningPathList } from "./adaptive-learning-path-list";
import { LessonContentViewer } from "./lesson-content-viewer";
import { LessonHeader, LessonNavigation } from "./lesson-header";
import { LessonTabs } from "./lesson-tabs";
import styles from "./learning-workspace.module.css";

type LearningCoursePageProps = {
  accessToken: string;
  activeLessonId?: string;
  course: LearningCourseOverview;
  courseSlug: string;
};

type LessonResult = {
  id: string;
  lesson: LearningLessonDetail | null;
  progress: LearningLessonProgress | null;
  error: "not-found" | "error" | null;
};

export function LearningCoursePage({
  accessToken,
  activeLessonId,
  course,
  courseSlug,
}: LearningCoursePageProps) {
  const searchParams = useSearchParams();
  const assessmentId = searchParams.get("assessment") || undefined;
  const isViewingAssessmentList = searchParams.get("view") === "assessments";
  const selectedLessonId =
    assessmentId || isViewingAssessmentList
      ? undefined
      : searchParams.get("lesson") || activeLessonId;
  const fromAttempt = searchParams.get("fromAttempt") || undefined;
  const isPathHome =
    !assessmentId && !isViewingAssessmentList && !selectedLessonId;

  const [isCurriculumOpen, setIsCurriculumOpen] = useState(false);
  const [hasOpenedOutline, setHasOpenedOutline] = useState(false);
  const curriculumDialog = useRef<HTMLDialogElement>(null);
  const curriculumTrigger = useRef<HTMLButtonElement>(null);
  const curriculumId = useId();

  const [pathResult, setPathResult] = useState<{
    path: AdaptiveLearningPath | null;
    error: boolean;
    attemptId?: string;
    attemptPending: boolean;
    run: number;
  }>();
  const [pathRun, setPathRun] = useState(0);
  const settledAttempt = useRef<string | undefined>(undefined);
  const [courseProgress, setCourseProgress] =
    useState<LearningCourseProgress | null>();
  const [lastVisitedLessonId, setLastVisitedLessonId] = useState<string>();
  const [lessonResult, setLessonResult] = useState<LessonResult>();
  const [lessonRun, setLessonRun] = useState(0);
  const [finishPending, setFinishPending] = useState(false);
  const [finishError, setFinishError] = useState<string>();
  const [finishedLesson, setFinishedLesson] = useState<string>();
  const [failedVisit, setFailedVisit] = useState<string>();
  const visitQueue = useRef(Promise.resolve());

  const path = pathResult?.path ?? null;
  const currentLesson =
    lessonResult?.id === selectedLessonId ? lessonResult : undefined;
  const completedLessons = new Set(courseProgress?.completedLessonIds ?? []);
  const resumeLessonId = lastVisitedLessonId ?? courseProgress?.resumeLessonId;
  const waitingForQuiz = Boolean(
    fromAttempt &&
    (pathResult?.attemptId !== fromAttempt ||
      (pathResult.attemptPending && pathResult.run !== pathRun)),
  );
  const pathLessons =
    path?.sections.flatMap((section) => section.lessons) ?? [];
  const selectedIndex = pathLessons.findIndex(
    ({ id }) => id === selectedLessonId,
  );
  const selectedSection = path?.sections.find((section) =>
    section.lessons.some(({ id }) => id === selectedLessonId),
  );
  const selectedPathLesson = pathLessons[selectedIndex];
  const isReview =
    selectedPathLesson?.reasons.some(
      ({ action }) => action === "REFRESH_SKILL",
    ) ?? false;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const attemptToCheck =
      fromAttempt === settledAttempt.current ? undefined : fromAttempt;

    async function loadPath() {
      let attemptPending = false;
      if (attemptToCheck) {
        try {
          for (let check = 0; check < 3 && !signal.aborted; check += 1) {
            const result = await getAdaptiveAttemptPath(
              course.id,
              attemptToCheck,
              accessToken,
              signal,
            );
            if (signal.aborted) return;
            attemptPending = result.status === "PENDING";
            if (attemptPending) continue;

            settledAttempt.current = attemptToCheck;
            if (result.status === "COMPLETED") {
              return { path: result.path, attemptPending };
            }
            break;
          }
        } catch {
          if (signal.aborted) return;
        }
      }
      if (signal.aborted) return;
      const path = await getAdaptiveLearningPath(
        course.id,
        accessToken,
        signal,
      );
      return { path, attemptPending };
    }

    async function loadProgress() {
      const progress = await getLearningCourseProgress(
        course.id,
        accessToken,
        signal,
      ).catch(() => null);
      if (!signal.aborted) setCourseProgress(progress);
    }

    if (!attemptToCheck) void loadProgress();
    void loadPath()
      .then((result) => {
        if (signal.aborted || !result) return;
        setPathResult({
          ...result,
          error: false,
          attemptId: fromAttempt,
          run: pathRun,
        });
      })
      .catch(() => {
        if (signal.aborted) return;
        setPathResult((previous) => ({
          path: previous?.path ?? null,
          error: true,
          attemptId: fromAttempt,
          attemptPending: false,
          run: pathRun,
        }));
      })
      .finally(() => {
        if (attemptToCheck && !signal.aborted) void loadProgress();
      });

    return () => controller.abort();
  }, [accessToken, course.id, fromAttempt, pathRun]);

  useEffect(() => {
    if (!selectedLessonId) return;
    const controller = new AbortController();
    const { signal } = controller;

    void getLearningLessonDetail(
      course.id,
      selectedLessonId,
      accessToken,
      signal,
    )
      .then(async (lesson) => {
        if (signal.aborted) return;
        visitQueue.current = visitQueue.current.then(async () => {
          if (signal.aborted) return;
          try {
            await recordLessonVisit(course.id, lesson.id, accessToken);
            if (!signal.aborted) {
              setLastVisitedLessonId(lesson.id);
              setFailedVisit(undefined);
            }
          } catch {
            if (!signal.aborted) setFailedVisit(lesson.id);
          }
        });

        const file = pickPrimaryFile(lesson.files);
        const mediaId =
          file?.type === "VIDEO" && !getYoutubeEmbedUrl(file.url)
            ? file.id
            : undefined;
        const progress = await getLearningLessonProgress(
          course.id,
          lesson.id,
          accessToken,
          mediaId,
          signal,
        ).catch(() => null);
        if (signal.aborted) return;
        setLessonResult({ id: lesson.id, lesson, progress, error: null });
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setLessonResult({
          id: selectedLessonId,
          lesson: null,
          progress: null,
          error:
            error instanceof ApiError && error.statusCode === 404
              ? "not-found"
              : "error",
        });
      });

    return () => controller.abort();
  }, [accessToken, course.id, lessonRun, selectedLessonId]);

  async function finishLesson(lessonId: string) {
    setFinishPending(true);
    setFinishError(undefined);
    try {
      await finishLearningLesson(course.id, lessonId, accessToken);
      setFinishedLesson(lessonId);
      setPathRun((run) => run + 1);
    } catch {
      setFinishError(lessonId);
    } finally {
      setFinishPending(false);
    }
  }

  useLayoutEffect(() => {
    const dialog = curriculumDialog.current;
    const trigger = curriculumTrigger.current;
    if (!isCurriculumOpen || !dialog) return;

    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) setIsCurriculumOpen(false);
    }

    dialog.showModal();
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      dialog.close();
      trigger?.focus({ preventScroll: true });
    };
  }, [isCurriculumOpen]);

  const assessments = useLearnerCourseAssessments({
    accessToken,
    courseId: course.id,
    enabled: isViewingAssessmentList,
  });
  const refreshWorkspace = () => setPathRun((run) => run + 1);

  const pathList = (
    <AdaptiveLearningPathList
      activeAssessmentId={assessmentId}
      activeLessonId={selectedLessonId}
      completedLessons={completedLessons}
      courseSlug={courseSlug}
      error={Boolean(pathResult?.error)}
      isLoading={pathResult === undefined}
      isUpdating={waitingForQuiz}
      isQuizPending={Boolean(pathResult?.attemptPending)}
      onNavigate={() => setIsCurriculumOpen(false)}
      onRetry={refreshWorkspace}
      path={path}
    />
  );

  const sidebar = (
    <div className="grid gap-5">
      {!isPathHome && pathList}
      <details
        className="rounded-lg border border-border bg-card p-4"
        onToggle={(event) => {
          if (event.currentTarget.open) setHasOpenedOutline(true);
        }}
      >
        <summary className="cursor-pointer font-semibold">
          Full course outline
        </summary>
        {hasOpenedOutline && (
          <div className="mt-4">
            <CourseCurriculumOutline courseSlug={courseSlug} />
          </div>
        )}
      </details>
    </div>
  );

  return (
    <div className={styles.workspace}>
      <LearningTopBar
        course={course}
        courseProgress={courseProgress}
        curriculumId={curriculumId}
        curriculumOpen={isCurriculumOpen}
        curriculumTrigger={curriculumTrigger}
        onOpenCurriculum={() => setIsCurriculumOpen(true)}
        onRetryProgress={() => {
          setCourseProgress(undefined);
          refreshWorkspace();
        }}
      />

      <div className={`wrap learning-wrap ${styles.layout}`}>
        <main className={styles.main} id="learning-content" tabIndex={-1}>
          {assessmentId ? (
            <LearnerAssessmentEntry
              key={assessmentId}
              accessToken={accessToken}
              assessmentId={assessmentId}
              courseId={course.id}
              courseSlug={courseSlug}
            />
          ) : isViewingAssessmentList ? (
            <CourseAssessmentList
              assessments={assessments.assessments}
              courseSlug={courseSlug}
              error={assessments.error}
              isLoading={assessments.isLoading}
            />
          ) : selectedLessonId ? (
            <LearningLessonPanel
              key={selectedLessonId}
              accessToken={accessToken}
              courseId={course.id}
              courseSlug={courseSlug}
              finished={finishedLesson === selectedLessonId}
              finishError={finishError === selectedLessonId}
              finishPending={finishPending}
              isReview={isReview}
              next={
                selectedIndex >= 0 ? pathLessons[selectedIndex + 1] : undefined
              }
              onFinish={() => void finishLesson(selectedLessonId)}
              onRetry={() => {
                setLessonResult(undefined);
                setLessonRun((run) => run + 1);
              }}
              previous={pathLessons[selectedIndex - 1]}
              result={currentLesson}
              sectionIndex={selectedSection?.sectionIndex}
              sectionTitle={selectedSection?.title}
              visitFailed={failedVisit === selectedLessonId}
            />
          ) : (
            <div className="grid gap-5">
              {resumeLessonId && (
                <Link
                  className={`${styles.utilityButton} justify-self-start`}
                  href={getLessonHref(courseSlug, resumeLessonId)}
                >
                  Continue last lesson
                </Link>
              )}
              {pathList}
            </div>
          )}
        </main>

        <aside aria-label="Course navigation" className={styles.sidebar}>
          {!isCurriculumOpen ? sidebar : null}
        </aside>
      </div>

      {isCurriculumOpen && (
        <dialog
          aria-labelledby={`${curriculumId}-title`}
          className={styles.dialog}
          id={curriculumId}
          ref={curriculumDialog}
          onCancel={(event) => {
            event.preventDefault();
            setIsCurriculumOpen(false);
          }}
        >
          <div className={styles.dialogHeader}>
            <h2 className="text-sm font-semibold" id={`${curriculumId}-title`}>
              Course navigation
            </h2>
            <button
              className={styles.utilityButton}
              onClick={() => setIsCurriculumOpen(false)}
              type="button"
            >
              <X aria-hidden="true" size={18} /> Close
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4">
            {sidebar}
          </div>
        </dialog>
      )}
    </div>
  );
}

function LearningLessonPanel({
  accessToken,
  courseId,
  courseSlug,
  finished,
  finishError,
  finishPending,
  isReview,
  next,
  onFinish,
  onRetry,
  previous,
  result,
  sectionIndex,
  sectionTitle,
  visitFailed,
}: {
  accessToken: string;
  courseId: string;
  courseSlug: string;
  finished: boolean;
  finishError: boolean;
  finishPending: boolean;
  isReview: boolean;
  next?: AdaptivePathLesson;
  onFinish: () => void;
  onRetry: () => void;
  previous?: AdaptivePathLesson;
  result?: LessonResult;
  sectionIndex?: number;
  sectionTitle?: string;
  visitFailed: boolean;
}) {
  if (!result) return <LessonLoadingState />;
  if (!result.lesson) {
    return (
      <LessonLoadFailed
        courseSlug={courseSlug}
        message={
          result.error === "not-found"
            ? "This lesson is unavailable."
            : "Unable to load this lesson."
        }
        onRetry={onRetry}
      />
    );
  }
  const { lesson, progress } = result;

  return (
    <div className={styles.lesson}>
      <Link
        className={`${styles.utilityButton} justify-self-start`}
        href={`/courses/${courseSlug}/learn`}
      >
        <ArrowLeft aria-hidden="true" size={16} /> Learning path
      </Link>
      <LessonHeader
        lesson={lesson}
        lessonNumber={lesson.lessonIndex + 1}
        sectionNumber={
          sectionIndex === undefined ? undefined : sectionIndex + 1
        }
        sectionTitle={sectionTitle ?? "Current lesson"}
      />
      <LessonContentViewer
        accessToken={accessToken}
        courseId={courseId}
        lesson={lesson}
        progress={progress}
      />
      <div className={styles.completion}>
        <button
          aria-busy={finishPending}
          className={styles.completionButton}
          disabled={finishPending}
          onClick={onFinish}
          type="button"
        >
          <Check aria-hidden="true" size={18} />
          {isReview ? "Finish review" : "Finish lesson"}
        </button>
        {finished && (
          <p role="status">
            Lesson activity saved.
            {Boolean(lesson.skills?.length) &&
              " Linked skills count toward course progress when mastered in quizzes."}
          </p>
        )}
        {finishError && (
          <p role="alert">Could not save lesson activity. Try again.</p>
        )}
        {visitFailed && (
          <p role="status">Could not save this as your last opened lesson.</p>
        )}
        {!progress && (
          <p role="status">Could not load saved lesson progress.</p>
        )}
      </div>
      <LessonNavigation
        courseSlug={courseSlug}
        nextLesson={next ?? null}
        previousLesson={previous ?? null}
      />
      <LessonTabs lesson={lesson} />
    </div>
  );
}

function LearningTopBar({
  course,
  curriculumId,
  curriculumOpen,
  curriculumTrigger,
  onOpenCurriculum,
  onRetryProgress,
  courseProgress,
}: {
  course: LearningCourseOverview;
  curriculumId: string;
  curriculumOpen: boolean;
  curriculumTrigger: RefObject<HTMLButtonElement | null>;
  onOpenCurriculum: () => void;
  onRetryProgress: () => void;
  courseProgress?: LearningCourseProgress | null;
}) {
  const percentage = courseProgress?.progressPercentage;
  const displayedProgress =
    percentage === undefined
      ? undefined
      : percentage >= 100
        ? 100
        : Math.min(99, Math.round(percentage));

  return (
    <header className={`nav ${styles.topBar}`}>
      <div className={`wrap learning-wrap ${styles.topBarInner}`}>
        <a className={styles.skipLink} href="#learning-content">
          Skip to learning content
        </a>
        <Link className={styles.backLink} href="/my-courses">
          <ArrowLeft aria-hidden="true" size={18} /> My courses
        </Link>

        <h1 className={styles.courseTitle}>{course.title}</h1>

        {courseProgress && displayedProgress !== undefined && (
          <div className={styles.courseProgress}>
            <span>
              {displayedProgress}% complete · {courseProgress.completedLessons}/
              {courseProgress.totalLessons} lessons
            </span>
            <progress
              aria-label="Course progress"
              max={100}
              value={displayedProgress}
            />
          </div>
        )}
        {courseProgress === null && (
          <div className={styles.courseProgress}>
            <button
              className={`${styles.utilityButton} justify-self-start`}
              onClick={onRetryProgress}
              type="button"
            >
              Retry progress
            </button>
          </div>
        )}

        <button
          aria-controls={curriculumOpen ? curriculumId : undefined}
          aria-expanded={curriculumOpen}
          aria-haspopup="dialog"
          className={`${styles.utilityButton} ${styles.outlineToggle}`}
          onClick={onOpenCurriculum}
          ref={curriculumTrigger}
          type="button"
        >
          <List aria-hidden="true" size={18} /> Course navigation
        </button>
      </div>
    </header>
  );
}

function LessonLoadingState() {
  return (
    <section
      aria-busy="true"
      className="rounded-lg border border-border bg-card p-5 shadow-sm"
      role="status"
    >
      <span className="sr-only">Loading lesson...</span>
      <div className="h-7 w-2/3 rounded-md bg-muted" />
      <div className="mt-5 aspect-video rounded-lg bg-muted" />
      <div className="mt-5 h-10 w-3/4 rounded-md bg-muted" />
      <div className="mt-4 h-24 rounded-md bg-muted" />
    </section>
  );
}

function LessonLoadFailed({
  courseSlug,
  message,
  onRetry,
}: {
  courseSlug: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <section className="rounded-lg border border-danger/20 bg-danger/5 px-5 py-14 text-center shadow-sm">
      <p className="text-sm font-semibold text-danger">Lesson unavailable</p>

      <h2 className="mt-2 text-2xl font-semibold leading-tight" role="alert">
        {message}
      </h2>

      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        Please try again, or return to the learning path.
      </p>

      <button
        className="mx-2 mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground"
        onClick={onRetry}
        type="button"
      >
        Try again
      </button>
      <Link
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-background px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
        href={`/courses/${courseSlug}/learn`}
      >
        Back to learning path
      </Link>
    </section>
  );
}

function getLessonHref(courseSlug: string, lessonId: string) {
  return `/courses/${courseSlug}/learn?lesson=${encodeURIComponent(lessonId)}`;
}

function CourseAssessmentList({
  assessments,
  courseSlug,
  error,
  isLoading,
}: {
  assessments: LearningAssessment[];
  courseSlug: string;
  error?: string | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <p className="text-sm text-muted-foreground">Loading assessments...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl border border-danger/20 bg-danger/5 p-6">
        <p className="text-sm font-semibold text-danger">
          Unable to load assessments
        </p>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </section>
    );
  }

  if (assessments.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <p className="text-sm font-semibold">No assessments yet</p>
        <p className="mt-2 text-sm text-muted-foreground">
          This course does not have any assessments available.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          Assessments
        </p>

        <h2 className="mt-2 text-2xl font-semibold">Course assessments</h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Choose an assessment to view details, attempts, history, and start or
          continue.
        </p>
      </div>

      <div className="mt-6 grid gap-4">
        {assessments.map((assessment) => (
          <Link
            className="group rounded-xl border border-border bg-background p-5 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            href={`/courses/${courseSlug}/learn?assessment=${encodeURIComponent(
              assessment.id,
            )}`}
            key={assessment.id}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-pill border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
                    Quiz
                  </span>

                  <span className="rounded-pill border border-border bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                    {assessment.totalPoints} pts
                  </span>
                </div>

                <h3 className="mt-3 break-words text-lg font-semibold text-foreground group-hover:text-primary">
                  {assessment.title}
                </h3>

                {assessment.description ? (
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                    {assessment.description}
                  </p>
                ) : null}
              </div>

              <div className="grid shrink-0 gap-2 text-sm text-muted-foreground sm:text-right">
                <span>
                  Time:{" "}
                  <strong className="text-foreground">
                    {assessment.timeLimitMinutes
                      ? `${assessment.timeLimitMinutes} min`
                      : "No limit"}
                  </strong>
                </span>

                <span>
                  Attempts:{" "}
                  <strong className="text-foreground">
                    {assessment.maxAttempts ?? "Unlimited"}
                  </strong>
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
