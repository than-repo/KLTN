"use client";

import { X } from "lucide-react";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { CourseStreak } from "../../api/adaptive-learning-api";
import type { LearningCourseProgress } from "../../types/learning-course";
import styles from "../learning-workspace.module.css";
import {
  CourseProgressSummary,
  getStreakGoal,
  LearningTopBar,
} from "./learning-top-bar";

const themeKey = "learning-workspace-theme";

type LearningWorkspaceProps = {
  children: ReactNode;
  courseTitle: string;
  onRetryProgress?: () => void;
  onRetryStreak?: () => void;
  progress?: LearningCourseProgress | null;
  renderSyllabus?: (onNavigate: () => void) => ReactNode;
  streak?: CourseStreak | null;
  viewKey: string;
};

export function LearningWorkspace({
  children,
  courseTitle,
  onRetryProgress,
  onRetryStreak,
  progress,
  renderSyllabus,
  streak,
  viewKey,
}: LearningWorkspaceProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const showDrawer = drawerOpen && Boolean(renderSyllabus);
  const main = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const themeOverride = useRef<"light" | "dark">(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const curriculumId = useId();

  useLayoutEffect(() => {
    const element = workspace.current;
    if (!element) return;

    try {
      const theme = localStorage.getItem(themeKey);
      if (theme === "light" || theme === "dark") {
        themeOverride.current = theme;
      }
    } catch {
      // The workspace can still match the system preference without storage.
    }

    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      element.dataset.theme =
        themeOverride.current ?? (systemTheme.matches ? "dark" : "light");
    };
    applyTheme();
    systemTheme.addEventListener("change", applyTheme);
    return () => systemTheme.removeEventListener("change", applyTheme);
  }, []);

  useLayoutEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [viewKey]);

  useLayoutEffect(() => {
    const panel = dialog.current;
    const opener = trigger.current;
    if (!showDrawer || !panel) return;

    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) setDrawerOpen(false);
    }

    panel.showModal();
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      panel.close();
      opener?.focus({ preventScroll: true });
    };
  }, [showDrawer]);

  function toggleTheme() {
    const element = workspace.current;
    if (!element) return;
    const theme = element.dataset.theme === "dark" ? "light" : "dark";
    themeOverride.current = theme;
    element.dataset.theme = theme;
    try {
      localStorage.setItem(themeKey, theme);
    } catch {
      // The current workspace already reflects the selected theme.
    }
  }

  function closeDrawer() {
    setDrawerOpen(false);
  }

  const syllabus = renderSyllabus && (
    <div className={styles.syllabusBody}>{renderSyllabus(closeDrawer)}</div>
  );

  function syllabusHeader(titleId?: string) {
    return (
      <div className={styles.syllabusHeader}>
        <div className={styles.syllabusTitle}>
          <div>
            <h2 id={titleId}>Course syllabus</h2>
            {progress && (
              <p>
                {progress.completedLessons} of {progress.totalLessons} lessons
                completed
              </p>
            )}
          </div>
          {titleId && (
            <button
              aria-label="Close course syllabus"
              className={styles.themeButton}
              onClick={closeDrawer}
              type="button"
            >
              <X aria-hidden="true" size={18} />
            </button>
          )}
        </div>
        {titleId && onRetryProgress && (
          <CourseProgressSummary
            progress={progress}
            onRetry={onRetryProgress}
          />
        )}
        {streak && <p>{getStreakGoal(streak)}</p>}
      </div>
    );
  }

  return (
    <div className={styles.workspace} ref={workspace}>
      <LearningTopBar
        courseTitle={courseTitle}
        curriculumId={curriculumId}
        curriculumOpen={showDrawer}
        curriculumTrigger={trigger}
        onOpenCurriculum={
          renderSyllabus ? () => setDrawerOpen(true) : undefined
        }
        onRetryProgress={onRetryProgress}
        onRetryStreak={onRetryStreak}
        onToggleTheme={toggleTheme}
        progress={progress}
        streak={streak}
      />
      <div className={styles.layout} data-syllabus={Boolean(renderSyllabus)}>
        <main
          className={styles.main}
          id="learning-content"
          ref={main}
          tabIndex={-1}
        >
          <div className={styles.stage}>{children}</div>
        </main>
        {renderSyllabus && (
          <aside aria-label="Course syllabus" className={styles.sidebar}>
            {syllabusHeader()}
            {!showDrawer && syllabus}
          </aside>
        )}
      </div>
      {showDrawer && (
        <dialog
          aria-labelledby={`${curriculumId}-title`}
          className={styles.dialog}
          id={curriculumId}
          onCancel={(event) => {
            event.preventDefault();
            closeDrawer();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDrawer();
          }}
          ref={dialog}
        >
          <div className={styles.drawerPanel}>
            {syllabusHeader(`${curriculumId}-title`)}
            {syllabus}
          </div>
        </dialog>
      )}
    </div>
  );
}
