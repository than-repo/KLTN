"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LearnerAssessmentEntry } from "@/features/assessments/components/learner-assessment-entry";
import { useLearnerCourseAssessments } from "@/features/assessments/hooks/use-learner-course-assessments";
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
import { useCourseStreak } from "../hooks/use-course-streak";
import { useLearningSyllabus } from "../hooks/use-learning-syllabus";
import type {
  AdaptiveLearningPath,
  LearningCourseOverview,
  LearningCourseProgress,
} from "../types/learning-course";
import { getLessonHref, pickPrimaryFile } from "../utils/learning-course";
import { getYoutubeEmbedUrl } from "../utils/media-url";
import { AdaptiveLearningPathList } from "./adaptive-learning-path-list";
import { CourseAssessmentList } from "./learning-space/course-assessment-list";
import {
  CourseSyllabus,
  type SyllabusMode,
} from "./learning-space/course-syllabus";
import { FullCourseSyllabus } from "./learning-space/full-course-syllabus";
import {
  LearningLessonPanel,
  type LearningLessonResult,
} from "./learning-space/learning-lesson-panel";
import { LearningWorkspace } from "./learning-space/learning-workspace";
import styles from "./learning-workspace.module.css";

type LearningCoursePageProps = {
  accessToken: string;
  activeLessonId?: string;
  course: LearningCourseOverview;
  courseSlug: string;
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
  const [lessonResult, setLessonResult] = useState<LearningLessonResult>();
  const [lessonRun, setLessonRun] = useState(0);
  const [finishPending, setFinishPending] = useState(false);
  const [finishError, setFinishError] = useState<string>();
  const [finishedLesson, setFinishedLesson] = useState<string>();
  const [failedVisit, setFailedVisit] = useState<string>();
  const visitQueue = useRef(Promise.resolve());
  const [syllabusMode, setSyllabusMode] = useState<SyllabusMode>("adaptive");
  const [fullSyllabusRequested, setFullSyllabusRequested] = useState(false);
  const fullSyllabus = useLearningSyllabus(
    course.id,
    accessToken,
    fullSyllabusRequested,
  );

  const path = pathResult?.path ?? null;
  const currentLesson =
    lessonResult?.id === selectedLessonId ? lessonResult : undefined;
  const studyLesson = currentLesson?.lesson;
  const { retryStreak, streak } = useCourseStreak(
    course.id,
    accessToken,
    studyLesson?.files.length ? studyLesson.id : undefined,
  );
  const completedLessons = courseProgress
    ? new Set(courseProgress.completedLessonIds)
    : undefined;
  const resumeLessonId = lastVisitedLessonId ?? courseProgress?.resumeLessonId;
  const waitingForQuiz = Boolean(
    fromAttempt &&
    (pathResult?.attemptId !== fromAttempt ||
      (pathResult.attemptPending && pathResult.run !== pathRun)),
  );
  const pathLessons =
    path?.sections.flatMap((section) => section.lessons) ?? [];
  const nextLessonId = path?.nextLessons.find(({ lessonId }) =>
    pathLessons.some(({ id }) => id === lessonId),
  )?.lessonId;
  const fullSections =
    syllabusMode === "full" ? fullSyllabus.result?.sections : undefined;
  const navigationLessons =
    fullSections?.flatMap((section) => section.lessons) ?? pathLessons;
  const selectedIndex = navigationLessons.findIndex(
    ({ id }) => id === selectedLessonId,
  );
  const selectedSection = (fullSections ?? path?.sections)?.find((section) =>
    section.lessons.some(({ id }) => id === selectedLessonId),
  );
  const selectedLesson = navigationLessons[selectedIndex];
  const selectedPathLesson = fullSections
    ? pathLessons.find(({ id }) => id === selectedLessonId)
    : selectedLesson;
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

  const assessments = useLearnerCourseAssessments({
    accessToken,
    courseId: course.id,
    enabled: isViewingAssessmentList,
  });

  function refreshWorkspace() {
    setPathRun((run) => run + 1);
  }

  function changeSyllabusMode(mode: SyllabusMode) {
    if (mode === "full") setFullSyllabusRequested(true);
    setSyllabusMode(mode);
  }

  function renderSyllabus(onNavigate?: () => void) {
    return (
      <CourseSyllabus mode={syllabusMode} onModeChange={changeSyllabusMode}>
        {syllabusMode === "adaptive" ? (
          <AdaptiveLearningPathList
            activeAssessmentId={assessmentId}
            activeLessonId={selectedLessonId}
            completedLessons={completedLessons}
            courseSlug={courseSlug}
            error={Boolean(pathResult?.error)}
            isLoading={pathResult === undefined}
            isUpdating={waitingForQuiz}
            isQuizPending={Boolean(pathResult?.attemptPending)}
            nextLessonId={nextLessonId}
            onNavigate={onNavigate}
            onRetry={refreshWorkspace}
            path={path}
          />
        ) : (
          <FullCourseSyllabus
            activeAssessmentId={assessmentId}
            activeLessonId={selectedLessonId}
            completedLessons={completedLessons}
            courseSlug={courseSlug}
            onNavigate={onNavigate}
            onRetry={fullSyllabus.retry}
            syllabus={fullSyllabus.result}
          />
        )}
      </CourseSyllabus>
    );
  }

  return (
    <LearningWorkspace
      courseTitle={course.title}
      onRetryProgress={() => {
        setCourseProgress(undefined);
        refreshWorkspace();
      }}
      onRetryStreak={retryStreak}
      progress={courseProgress}
      renderSyllabus={isPathHome ? undefined : renderSyllabus}
      streak={streak}
      viewKey={JSON.stringify([
        assessmentId,
        selectedLessonId,
        isViewingAssessmentList,
      ])}
    >
      {assessmentId ? (
        <LearnerAssessmentEntry
          key={assessmentId}
          accessToken={accessToken}
          assessmentId={assessmentId}
          courseId={course.id}
          courseSlug={courseSlug}
        />
      ) : isViewingAssessmentList ? (
        <div className="grid gap-3">
          <Link
            className={`${styles.backLink} justify-self-start`}
            href={`/courses/${courseSlug}/learn`}
          >
            <ArrowLeft aria-hidden="true" size={16} /> Learning path
          </Link>
          <CourseAssessmentList
            assessments={assessments.assessments}
            courseSlug={courseSlug}
            error={assessments.error}
            isLoading={assessments.isLoading}
          />
        </div>
      ) : selectedLessonId ? (
        <LearningLessonPanel
          key={selectedLessonId}
          accessToken={accessToken}
          completed={Boolean(completedLessons?.has(selectedLessonId))}
          courseId={course.id}
          courseSlug={courseSlug}
          finished={finishedLesson === selectedLessonId}
          finishError={finishError === selectedLessonId}
          finishPending={finishPending}
          isRecommendedNext={selectedLessonId === nextLessonId}
          isReview={isReview}
          next={
            selectedIndex >= 0
              ? navigationLessons[selectedIndex + 1]
              : undefined
          }
          onFinish={() => void finishLesson(selectedLessonId)}
          onRetry={() => {
            setLessonResult(undefined);
            setLessonRun((run) => run + 1);
          }}
          pathLesson={selectedLesson}
          previous={navigationLessons[selectedIndex - 1]}
          result={currentLesson}
          sectionIndex={selectedSection?.sectionIndex}
          sectionTitle={selectedSection?.title}
          visitFailed={failedVisit === selectedLessonId}
        />
      ) : (
        <div className={styles.pathHome}>
          <header className={styles.pathHeading}>
            <h2>Your learning path</h2>
            <div className="flex flex-wrap gap-2">
              {Boolean(path?.courseAssessments.length) && (
                <Link
                  className={styles.utilityButton}
                  href={`/courses/${courseSlug}/learn?view=assessments`}
                >
                  Quizzes
                </Link>
              )}
              {resumeLessonId && (
                <Link
                  className={styles.completionButton}
                  href={getLessonHref(courseSlug, resumeLessonId)}
                >
                  Continue last lesson{" "}
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              )}
            </div>
          </header>
          {renderSyllabus()}
        </div>
      )}
    </LearningWorkspace>
  );
}
