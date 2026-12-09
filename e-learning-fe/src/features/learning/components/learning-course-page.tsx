"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { LearnerAssessmentEntry } from "@/features/assessments/components/learner-assessment-entry";
import { useLearnerCourseAssessments } from "@/features/assessments/hooks/use-learner-course-assessments";
import { ApiError } from "@/lib/api/client";

import {
  getCourseLearning,
  getLearningLessonDetail,
  getLearningSectionLessons,
  getLearningSections,
} from "../api/learning-course-api";
import {
  getLearningCourseProgress,
  getLearningLessonProgress,
  recordLessonVisit,
  setLearningLessonCompletion,
} from "../api/learning-progress-api";
import type {
  LearningAssessment,
  LearningCourseOverview,
  LearningCompletion,
  LearningCourseProgress,
  LearningLessonDetail,
  LearningLessonProgress,
  LearningLessonSummary,
  LearningPaginationMeta,
  LearningSectionSummary,
} from "../types/learning-course";
import {
  flattenLessons,
  pickPrimaryFile,
  type LessonBundle,
} from "../utils/learning-course";
import { getYoutubeEmbedUrl } from "../utils/media-url";
import { CourseCurriculumSidebar } from "./course-curriculum-sidebar";
import { LessonContentViewer } from "./lesson-content-viewer";
import { LessonHeader } from "./lesson-header";
import { LessonTabs } from "./lesson-tabs";

const SECTION_PAGE_LIMIT = 20;
const LESSON_PAGE_LIMIT = 20;

type LearningCoursePageProps = {
  accessToken: string;
  activeLessonId?: string;
  course: LearningCourseOverview;
  courseSlug: string;
};

export type SectionLessonsState = {
  hasError: boolean;
  isLoading: boolean;
  lessons: LearningLessonSummary[];
  meta: LearningPaginationMeta | null;
};

type LessonLoadError = "not-found" | "error" | "curriculum" | null;

type LoadedLessonContext = LessonBundle & {
  nextLesson: LessonBundle["lesson"] | null;
  previousLesson: LessonBundle["lesson"] | null;
};

export function LearningCoursePage({
  accessToken,
  activeLessonId,
  course,
  courseSlug,
}: LearningCoursePageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeView = searchParams.get("view");
  const activeAssessmentId = searchParams.get("assessment") ?? undefined;
  const requestedLessonId = searchParams.get("lesson") ?? activeLessonId;

  const isViewingAssessmentList = activeView === "assessments";
  const isViewingAssessment = Boolean(activeAssessmentId);
  const shouldShowLesson = !isViewingAssessmentList && !isViewingAssessment;

  const [isCurriculumOpen, setIsCurriculumOpen] = useState(false);
  const curriculumDialog = useRef<HTMLDialogElement>(null);
  const curriculumTrigger = useRef<HTMLButtonElement>(null);
  const curriculumId = useId();
  const [sectionsRequest, setSectionsRequest] = useState({ page: 1 });
  const [sectionsResult, setSectionsResult] = useState<{
    request: typeof sectionsRequest;
    sections: LearningSectionSummary[];
    meta: LearningPaginationMeta | null;
    hasError: boolean;
  }>();
  const sections = sectionsResult?.sections ?? [];
  const sectionsMeta = sectionsResult?.meta ?? null;
  const isSectionsLoading = sectionsResult?.request !== sectionsRequest;
  const sectionsError = !isSectionsLoading && Boolean(sectionsResult?.hasError);
  const [sectionLessonsById, setSectionLessonsById] = useState<
    Record<string, SectionLessonsState>
  >({});
  const pendingSectionLessons = useRef(new Set<string>());
  const [lessonOrder, setLessonOrder] = useState<LessonBundle[] | null>();
  const [courseProgress, setCourseProgress] =
    useState<LearningCourseProgress | null>();
  const [lastVisitedLessonId, setLastVisitedLessonId] = useState<string>();
  const [latestCompletion, setLatestCompletion] =
    useState<LearningCompletion>();
  const [completionOverrides, setCompletionOverrides] = useState<
    Record<string, boolean | undefined>
  >({});
  const [completionPending, setCompletionPending] = useState(false);
  const [completionError, setCompletionError] = useState<string>();
  const [failedVisit, setFailedVisit] = useState<string>();
  const visitQueue = useRef(Promise.resolve());
  const missingLessons = useRef(new Set<string>());
  const [navigationRetry, setNavigationRetry] = useState(0);
  const [lessonRetry, setLessonRetry] = useState(0);
  const [lessonResult, setLessonResult] = useState<{
    id: string;
    lesson: LearningLessonDetail | null;
    progress: LearningLessonProgress | null;
    error: LessonLoadError;
  }>();
  const completedLessonIds = new Set(courseProgress?.completedLessonIds ?? []);
  for (const [lessonId, completed] of Object.entries(completionOverrides)) {
    if (completed) completedLessonIds.add(lessonId);
    else completedLessonIds.delete(lessonId);
  }
  const firstLessonId = lessonOrder?.[0]?.lesson.id;
  const resumeLessonId = lastVisitedLessonId ?? courseProgress?.resumeLessonId;
  const waitingForResume = !requestedLessonId && courseProgress === undefined;
  const selectedLessonId = waitingForResume
    ? undefined
    : (requestedLessonId ?? resumeLessonId ?? firstLessonId);
  const currentLessonResult =
    lessonResult?.id === selectedLessonId ? lessonResult : undefined;
  const activeLesson = currentLessonResult?.lesson ?? null;
  const curriculumUnavailable =
    !selectedLessonId &&
    (lessonOrder === null ||
      (lessonOrder?.length === 0 && course.contentSummary.lessonCount > 0));
  const lessonIndex =
    lessonOrder?.findIndex(({ lesson }) => lesson.id === selectedLessonId) ??
    -1;
  const currentBundle = lessonOrder?.[lessonIndex];
  const loadedLessonContext = currentBundle
    ? {
        ...currentBundle,
        nextLesson: lessonOrder?.[lessonIndex + 1]?.lesson ?? null,
        previousLesson: lessonOrder?.[lessonIndex - 1]?.lesson ?? null,
      }
    : null;
  const firstLoadedLessonHref = firstLessonId
    ? getLessonHref(courseSlug, firstLessonId)
    : null;

  useEffect(() => {
    let active = true;
    const { page } = sectionsRequest;

    void getLearningSections(course.id, accessToken, {
      limit: SECTION_PAGE_LIMIT,
      page,
    })
      .then((response) => {
        if (!active) return;
        setSectionsResult((current) => ({
          request: sectionsRequest,
          sections:
            page === 1
              ? getOrderedSections(response.data)
              : mergeSections(current?.sections ?? [], response.data),
          meta: response.meta,
          hasError: false,
        }));
      })
      .catch(() => {
        if (!active) return;
        setSectionsResult((current) => ({
          request: sectionsRequest,
          sections: current?.sections ?? [],
          meta: current?.meta ?? null,
          hasError: true,
        }));
      });

    return () => {
      active = false;
    };
  }, [accessToken, course.id, sectionsRequest]);

  function retryLessonNavigation() {
    setLessonOrder(undefined);
    setNavigationRetry((run) => run + 1);
  }

  function loadNextSectionsPage() {
    setSectionsRequest({ page: sectionsMeta ? sectionsMeta.page + 1 : 1 });
  }

  const loadSectionLessons = useCallback(
    async (sectionId: string, page = 1) => {
      const pending = pendingSectionLessons.current;
      if (pending.has(sectionId)) return;
      pending.add(sectionId);

      setSectionLessonsById((currentState) => ({
        ...currentState,
        [sectionId]: {
          hasError: false,
          isLoading: true,
          lessons: currentState[sectionId]?.lessons ?? [],
          meta: currentState[sectionId]?.meta ?? null,
        },
      }));

      try {
        const response = await getLearningSectionLessons(
          course.id,
          sectionId,
          accessToken,
          {
            limit: LESSON_PAGE_LIMIT,
            page,
          },
        );
        setSectionLessonsById((currentState) => {
          const currentSectionState = currentState[sectionId];

          return {
            ...currentState,
            [sectionId]: {
              hasError: false,
              isLoading: false,
              lessons:
                page === 1
                  ? getOrderedLessonSummaries(response.data)
                  : mergeLessons(
                      currentSectionState?.lessons ?? [],
                      response.data,
                    ),
              meta: response.meta,
            },
          };
        });
      } catch {
        setSectionLessonsById((currentState) => ({
          ...currentState,
          [sectionId]: {
            hasError: true,
            isLoading: false,
            lessons: currentState[sectionId]?.lessons ?? [],
            meta: currentState[sectionId]?.meta ?? null,
          },
        }));
      } finally {
        pending.delete(sectionId);
      }
    },
    [accessToken, course.id],
  );

  useEffect(() => {
    let active = true;

    void getCourseLearning(course.id, accessToken)
      .then(({ sections: curriculum }) => {
        if (!active) return;
        setLessonOrder(flattenLessons(curriculum));
      })
      .catch(() => {
        if (active) setLessonOrder(null);
      });

    return () => {
      active = false;
    };
  }, [accessToken, course.id, navigationRetry]);

  useEffect(() => {
    let active = true;
    void getLearningCourseProgress(course.id, accessToken)
      .then((progress) => {
        if (active) setCourseProgress(progress);
      })
      .catch(() => {
        if (active) setCourseProgress(null);
      });
    return () => {
      active = false;
    };
  }, [accessToken, course.id]);

  useEffect(() => {
    if (!shouldShowLesson || !selectedLessonId) return;

    let active = true;
    void getLearningLessonDetail(course.id, selectedLessonId, accessToken)
      .then(async (lesson) => {
        if (!active) return;
        const primary = pickPrimaryFile(lesson.files);
        const mediaId =
          primary?.type === "VIDEO" && !getYoutubeEmbedUrl(primary.url)
            ? primary.id
            : undefined;
        const progress = await getLearningLessonProgress(
          course.id,
          lesson.id,
          accessToken,
          mediaId,
        ).catch(() => null);
        if (!active) return;
        setLessonResult({
          id: selectedLessonId,
          lesson,
          progress,
          error: null,
        });
        visitQueue.current = visitQueue.current.then(async () => {
          if (!active) return;
          try {
            await recordLessonVisit(course.id, lesson.id, accessToken);
            if (active) {
              setLastVisitedLessonId(lesson.id);
              setFailedVisit(undefined);
            }
          } catch {
            if (active) setFailedVisit(lesson.id);
          }
        });
      })
      .catch((error) => {
        if (!active) return;
        const notFound = error instanceof ApiError && error.statusCode === 404;
        if (notFound) missingLessons.current.add(selectedLessonId);
        setLessonResult({
          id: selectedLessonId,
          lesson: null,
          progress: null,
          error: notFound ? "not-found" : "error",
        });
      });

    return () => {
      active = false;
    };
  }, [accessToken, course.id, lessonRetry, selectedLessonId, shouldShowLesson]);

  useEffect(() => {
    if (!shouldShowLesson || currentLessonResult?.error !== "not-found") return;
    const missing = missingLessons.current;
    const fallback =
      resumeLessonId && !missing.has(resumeLessonId)
        ? resumeLessonId
        : lessonOrder?.find(({ lesson }) => !missing.has(lesson.id))?.lesson.id;
    if (fallback) router.replace(getLessonHref(courseSlug, fallback));
  }, [
    courseSlug,
    currentLessonResult,
    lessonOrder,
    resumeLessonId,
    router,
    shouldShowLesson,
  ]);

  async function updateLessonCompletion(lessonId: string, completed: boolean) {
    setCompletionPending(true);
    setCompletionError(undefined);
    try {
      const completion = await setLearningLessonCompletion(
        course.id,
        lessonId,
        accessToken,
        completed,
      );
      setLatestCompletion(completion);
      setCompletionOverrides((current) => ({
        ...current,
        [lessonId]: completion.completedAt !== null,
      }));
    } catch {
      setCompletionError(lessonId);
    } finally {
      setCompletionPending(false);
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

  const {
    assessments,
    error: assessmentsError,
    isLoading: isAssessmentsLoading,
  } = useLearnerCourseAssessments({
    accessToken,
    courseId: course.id,
    enabled: Boolean(accessToken && course.id),
  });

  const sidebar = (
    <>
      <CourseCurriculumSidebar
        activeAssessmentId={activeAssessmentId}
        activeLessonId={isViewingAssessment ? undefined : activeLesson?.id}
        assessments={assessments}
        completedLessonIds={completedLessonIds}
        courseSlug={course.slug}
        isLoadingSections={isSectionsLoading}
        onLessonClick={() => setIsCurriculumOpen(false)}
        onLoadSectionLessons={loadSectionLessons}
        onLoadSections={loadNextSectionsPage}
        sectionLessonsById={sectionLessonsById}
        sections={sections}
        sectionsError={sectionsError}
        sectionsMeta={sectionsMeta}
      />

      <AssessmentSidebarNotice
        error={assessmentsError}
        isLoading={isAssessmentsLoading}
      />
    </>
  );

  return (
    <div className="min-h-screen bg-surface-pearl text-foreground">
      <LearningTopBar
        course={course}
        progressPercentage={
          latestCompletion?.progressPercentage ??
          courseProgress?.progressPercentage ??
          course.progressPercentage
        }
        curriculumId={curriculumId}
        curriculumOpen={isCurriculumOpen}
        curriculumTrigger={curriculumTrigger}
        onOpenCurriculum={() => setIsCurriculumOpen(true)}
      />

      <div className="mx-auto grid w-full max-w-[1500px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8">
        <main className="min-w-0">
          {shouldShowLesson &&
          activeLesson &&
          sectionsError &&
          !sectionsMeta ? (
            <div className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-danger/20 bg-card p-4 text-sm">
              <p role="alert">Unable to load course sections.</p>
              <button
                className="font-semibold text-primary underline"
                onClick={loadNextSectionsPage}
                type="button"
              >
                Retry sections
              </button>
            </div>
          ) : null}
          {isViewingAssessment && activeAssessmentId ? (
            accessToken ? (
              <LearnerAssessmentEntry
                key={activeAssessmentId}
                accessToken={accessToken}
                assessmentId={activeAssessmentId}
                courseId={course.id}
                courseSlug={course.slug}
              />
            ) : (
              <AssessmentAuthRequired />
            )
          ) : isViewingAssessmentList ? (
            <CourseAssessmentList
              assessments={assessments}
              courseSlug={course.slug}
              error={assessmentsError}
              isLoading={isAssessmentsLoading}
            />
          ) : (
            <LearningLessonPanel
              key={selectedLessonId}
              accessToken={accessToken}
              activeLesson={activeLesson}
              completed={
                selectedLessonId
                  ? (completionOverrides[selectedLessonId] ??
                    (currentLessonResult?.progress
                      ? currentLessonResult.progress.completedAt !== null
                      : completedLessonIds.has(selectedLessonId)))
                  : false
              }
              completionError={completionError === selectedLessonId}
              completionPending={completionPending}
              courseId={course.id}
              courseSlug={course.slug}
              firstLessonHref={firstLoadedLessonHref}
              isLoading={
                selectedLessonId
                  ? !currentLessonResult
                  : waitingForResume || lessonOrder === undefined
              }
              lessonContext={loadedLessonContext}
              lessonError={
                currentLessonResult?.error ??
                (curriculumUnavailable ? "curriculum" : null)
              }
              navigationUnavailable={lessonOrder === null}
              onCompletionChange={updateLessonCompletion}
              progress={currentLessonResult?.progress ?? null}
              visitFailed={failedVisit === selectedLessonId}
              onRetryNavigation={retryLessonNavigation}
              onRetry={() => {
                if (selectedLessonId) {
                  setLessonResult(undefined);
                  setLessonRetry((run) => run + 1);
                } else {
                  retryLessonNavigation();
                  if (sectionsError && !sectionsMeta) loadNextSectionsPage();
                }
              }}
            />
          )}
        </main>

        <aside
          aria-label="Course curriculum"
          className="hidden min-w-0 lg:sticky lg:top-[88px] lg:block lg:max-h-[calc(100vh-110px)] lg:self-start lg:overflow-y-auto"
        >
          {!isCurriculumOpen ? sidebar : null}
        </aside>
      </div>

      {isCurriculumOpen ? (
        <dialog
          aria-labelledby={`${curriculumId}-title`}
          className="fixed inset-0 m-auto h-[calc(100dvh-1.5rem)] max-h-none w-[calc(100%-1.5rem)] max-w-none flex-col overflow-hidden rounded-lg border border-border bg-card text-foreground shadow-xl backdrop:bg-black/50 open:flex lg:open:hidden"
          id={curriculumId}
          ref={curriculumDialog}
          onCancel={(event) => {
            event.preventDefault();
            setIsCurriculumOpen(false);
          }}
        >
          <div className="flex items-center justify-between gap-4 border-b border-border bg-background px-4 py-3">
            <div className="min-w-0">
              <h2
                className="text-sm font-semibold text-primary"
                id={`${curriculumId}-title`}
              >
                Course curriculum
              </h2>
              <p className="truncate text-sm">{course.title}</p>
            </div>
            <button
              className="min-h-11 shrink-0 rounded-md border border-border bg-card px-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
              onClick={() => setIsCurriculumOpen(false)}
              type="button"
            >
              Close
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4">
            {sidebar}
          </div>
        </dialog>
      ) : null}
    </div>
  );
}

function LearningLessonPanel({
  accessToken,
  activeLesson,
  completed,
  completionError,
  completionPending,
  courseId,
  courseSlug,
  firstLessonHref,
  isLoading,
  lessonContext,
  lessonError,
  navigationUnavailable,
  onCompletionChange,
  onRetry,
  onRetryNavigation,
  progress,
  visitFailed,
}: {
  accessToken: string;
  activeLesson: LearningLessonDetail | null;
  completed: boolean;
  completionError: boolean;
  completionPending: boolean;
  courseId: string;
  courseSlug: string;
  firstLessonHref: string | null;
  isLoading: boolean;
  lessonContext: LoadedLessonContext | null;
  lessonError: LessonLoadError;
  navigationUnavailable: boolean;
  onCompletionChange: (lessonId: string, completed: boolean) => Promise<void>;
  onRetry: () => void;
  onRetryNavigation: () => void;
  progress: LearningLessonProgress | null;
  visitFailed: boolean;
}) {
  if (isLoading) {
    return <LessonLoadingState />;
  }

  if (lessonError === "not-found") {
    return <LessonNotFound firstLessonHref={firstLessonHref} />;
  }

  if (lessonError) {
    return (
      <LessonLoadFailed
        courseSlug={courseSlug}
        message={
          lessonError === "curriculum"
            ? "Unable to load the course curriculum."
            : "Unable to load this lesson."
        }
        onRetry={onRetry}
      />
    );
  }

  if (!activeLesson) {
    return <EmptyCourseState courseSlug={courseSlug} />;
  }

  return (
    <div className="grid gap-5">
      <LessonContentViewer
        accessToken={accessToken}
        courseId={courseId}
        lesson={activeLesson}
        progress={progress}
        sectionTitle={lessonContext?.section.title ?? "Current lesson"}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          aria-busy={completionPending}
          className={[
            "rounded-md border px-4 py-2 text-sm font-semibold disabled:opacity-70",
            completed
              ? "border-emerald-700 bg-emerald-700 text-white enabled:hover:bg-emerald-800"
              : "border-border bg-card enabled:hover:border-primary",
          ].join(" ")}
          disabled={completionPending}
          onClick={() => void onCompletionChange(activeLesson.id, !completed)}
          type="button"
        >
          {completed ? "Completed" : "Mark as Complete"}
        </button>
        {completionError && (
          <p role="alert">Could not save completion. Try again.</p>
        )}
        {visitFailed && (
          <p role="status">Could not save this as your last opened lesson.</p>
        )}
        {!progress && !visitFailed && (
          <p role="status">Could not load saved lesson progress.</p>
        )}
      </div>

      <LessonHeader
        courseSlug={courseSlug}
        lesson={activeLesson}
        lessonNumber={
          lessonContext?.lessonNumber ?? activeLesson.lessonIndex + 1
        }
        nextLesson={lessonContext?.nextLesson ?? null}
        previousLesson={lessonContext?.previousLesson ?? null}
        sectionNumber={lessonContext?.sectionNumber}
        sectionTitle={lessonContext?.section.title ?? "Current lesson"}
      />

      {navigationUnavailable ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4 text-sm">
          <p>Lesson navigation could not be loaded.</p>
          <button
            className="font-semibold text-primary underline"
            onClick={onRetryNavigation}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : null}

      <LessonTabs lesson={activeLesson} />
    </div>
  );
}

function LearningTopBar({
  course,
  curriculumId,
  curriculumOpen,
  curriculumTrigger,
  onOpenCurriculum,
  progressPercentage,
}: {
  course: LearningCourseOverview;
  curriculumId: string;
  curriculumOpen: boolean;
  curriculumTrigger: RefObject<HTMLButtonElement | null>;
  onOpenCurriculum: () => void;
  progressPercentage: number;
}) {
  const courseCompleted = progressPercentage >= 100;
  const displayedProgress = courseCompleted
    ? 100
    : Math.min(99, Math.round(progressPercentage));

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 text-foreground shadow-sm backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1500px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          className="shrink-0 rounded-md border border-border bg-background px-4 py-2 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
          href="/my-courses"
        >
          Back
        </Link>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Learning workspace
          </p>

          <h1 className="truncate text-base font-semibold leading-tight sm:text-lg">
            {course.title}
          </h1>
        </div>

        <div className="hidden shrink-0 items-center gap-2 text-xs font-semibold sm:flex">
          <TopBarStat
            label="Sections"
            value={course.contentSummary.sectionCount}
          />
          <TopBarStat
            label="Lessons"
            value={course.contentSummary.lessonCount}
          />
          <TopBarStat
            completed={courseCompleted}
            label="Progress"
            value={`${displayedProgress}%`}
          />
        </div>

        <button
          aria-controls={curriculumOpen ? curriculumId : undefined}
          aria-expanded={curriculumOpen}
          aria-haspopup="dialog"
          className="min-h-11 shrink-0 rounded-md border border-border bg-background px-3 text-sm font-semibold transition-colors hover:border-primary hover:text-primary lg:hidden"
          onClick={onOpenCurriculum}
          ref={curriculumTrigger}
          type="button"
        >
          Curriculum
        </button>
      </div>
    </header>
  );
}

function TopBarStat({
  completed = false,
  label,
  value,
}: {
  completed?: boolean;
  label: string;
  value: number | string;
}) {
  return (
    <span
      className={[
        "rounded-md border px-3 py-1",
        completed
          ? "border-emerald-700 bg-emerald-700 text-white"
          : "border-border bg-background",
      ].join(" ")}
    >
      {value} {label}
    </span>
  );
}

function AssessmentSidebarNotice({
  error,
  isLoading,
}: {
  error?: string | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <p className="mt-3 rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
        Loading assessments...
      </p>
    );
  }

  if (error) {
    return (
      <p className="mt-3 rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-xs text-danger">
        Unable to load assessments.
      </p>
    );
  }

  return null;
}

function AssessmentAuthRequired() {
  return (
    <section className="rounded-lg border border-border bg-card px-5 py-14 text-center shadow-sm">
      <p className="text-sm font-semibold text-primary">Assessment locked</p>

      <h2 className="mt-2 text-2xl font-semibold leading-tight">
        Please sign in to view this assessment.
      </h2>

      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        Your session is required to load assessment attempts, history, and
        results.
      </p>

      <Link
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus"
        href="/login"
      >
        Go to login
      </Link>
    </section>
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
        Please try again, or return to the course detail page.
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
        href={`/courses/${courseSlug}`}
      >
        Back to course
      </Link>
    </section>
  );
}

function LessonNotFound({
  firstLessonHref,
}: {
  firstLessonHref: string | null;
}) {
  return (
    <section className="rounded-lg border border-border bg-card px-5 py-14 text-center shadow-sm">
      <p className="text-sm font-semibold text-primary">Lesson not found</p>

      <h2 className="mt-2 text-2xl font-semibold leading-tight">
        This lesson is not available.
      </h2>

      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        The lesson link may be stale, or this lesson is no longer part of the
        published course content.
      </p>

      {firstLessonHref ? (
        <Link
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus"
          href={firstLessonHref}
        >
          Open first loaded lesson
        </Link>
      ) : null}
    </section>
  );
}

function EmptyCourseState({ courseSlug }: { courseSlug: string }) {
  return (
    <section className="rounded-lg border border-border bg-card px-5 py-14 text-center shadow-sm">
      <p className="text-sm font-semibold text-primary">No lessons</p>

      <h2 className="mt-2 text-2xl font-semibold leading-tight">
        This course does not have learning content yet.
      </h2>

      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        Check the course detail page for the latest course information.
      </p>

      <Link
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-background px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
        href={`/courses/${courseSlug}`}
      >
        Back to course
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
                  Passing:{" "}
                  <strong className="text-foreground">
                    {assessment.passingScore ?? "No minimum"}
                  </strong>
                </span>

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

function getOrderedSections(sections: LearningSectionSummary[]) {
  return [...sections].sort(
    (first, second) => first.sectionIndex - second.sectionIndex,
  );
}

function getOrderedLessonSummaries(lessons: LearningLessonSummary[]) {
  return [...lessons].sort(
    (first, second) => first.lessonIndex - second.lessonIndex,
  );
}

function mergeSections(
  currentSections: LearningSectionSummary[],
  nextSections: LearningSectionSummary[],
) {
  const sectionsById = new Map<string, LearningSectionSummary>();

  [...currentSections, ...nextSections].forEach((section) => {
    sectionsById.set(section.id, section);
  });

  return getOrderedSections([...sectionsById.values()]);
}

function mergeLessons(
  currentLessons: LearningLessonSummary[],
  nextLessons: LearningLessonSummary[],
) {
  const lessonsById = new Map<string, LearningLessonSummary>();

  [...currentLessons, ...nextLessons].forEach((lesson) => {
    lessonsById.set(lesson.id, lesson);
  });

  return getOrderedLessonSummaries([...lessonsById.values()]);
}
