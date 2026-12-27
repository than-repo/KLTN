"use client";

import {
  Download,
  ExternalLink,
  FileText,
  FolderDown,
  Sparkles,
} from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import {
  isLocalLessonMediaUrl,
  resolveLessonMediaUrl,
} from "@/lib/api/lesson-media-url";
import type {
  AdaptivePathAssessment,
  LearningFile,
  LearningLessonDetail,
} from "../types/learning-course";
import { mediaTypeLabels, mediaTypeMarks } from "../utils/learning-course";
import { SyllabusAssessmentLink } from "./learning-space/syllabus-assessment-link";
import styles from "./learning-workspace.module.css";

const tabIcons = {
  overview: FileText,
  resources: FolderDown,
  quizzes: Sparkles,
};
type LearningTab = keyof typeof tabIcons;

type LessonTabsProps = {
  assessments?: AdaptivePathAssessment[];
  courseSlug: string;
  lesson: LearningLessonDetail;
};

export function LessonTabs({
  assessments = [],
  courseSlug,
  lesson,
}: LessonTabsProps) {
  const [selectedTab, setSelectedTab] = useState<LearningTab>("overview");
  const tabId = useId();
  const tabs: LearningTab[] = ["overview", "resources"];
  if (assessments.length) tabs.push("quizzes");
  const activeTab = tabs.includes(selectedTab) ? selectedTab : "overview";
  const labels = {
    overview: "Overview",
    resources: "Resources",
    quizzes: "Quizzes",
  };

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = tabs.indexOf(activeTab);
    const offset = event.key === "ArrowLeft" ? -1 : 1;
    let nextIndex = (currentIndex + offset + tabs.length) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    setSelectedTab(tabs[nextIndex]);
    event.currentTarget
      .querySelectorAll<HTMLButtonElement>("button")
      [nextIndex]?.focus();
  }

  return (
    <section aria-label="Lesson details" className={styles.tabCard}>
      <div
        aria-label="Lesson details"
        className={styles.tabList}
        onKeyDown={handleTabKey}
        role="tablist"
      >
        {tabs.map((tab) => {
          const Icon = tabIcons[tab];
          return (
            <button
              key={tab}
              aria-controls={`${tabId}-${tab}-panel`}
              aria-selected={activeTab === tab}
              id={`${tabId}-${tab}`}
              onClick={() => setSelectedTab(tab)}
              role="tab"
              tabIndex={activeTab === tab ? 0 : -1}
              type="button"
            >
              <Icon
                aria-hidden="true"
                className={tab === "quizzes" ? styles.quizIcon : undefined}
                size={16}
              />
              {labels[tab]}
              {tab === "resources" && (
                <span className={styles.tabCount}>{lesson.files.length}</span>
              )}
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => (
        <div
          key={tab}
          aria-labelledby={`${tabId}-${tab}`}
          className={styles.tabPanel}
          hidden={activeTab !== tab}
          id={`${tabId}-${tab}-panel`}
          role="tabpanel"
          tabIndex={0}
        >
          {tab === "overview" && <LessonOverview lesson={lesson} />}
          {tab === "resources" && <LessonResources files={lesson.files} />}
          {tab === "quizzes" &&
            assessments.map((assessment) => (
              <SyllabusAssessmentLink
                assessment={assessment}
                courseSlug={courseSlug}
                key={assessment.id}
              />
            ))}
        </div>
      ))}
    </section>
  );
}

function LessonOverview({ lesson }: { lesson: LearningLessonDetail }) {
  const skills = lesson.skills ?? [];

  return (
    <div className="grid max-w-[68ch] gap-5">
      <div>
        <h3 className="text-lg font-semibold leading-tight">Lesson overview</h3>
        <p className="mt-3 whitespace-pre-line break-words text-base leading-7 text-muted-foreground">
          {lesson.description ?? "No overview has been added for this lesson."}
        </p>
      </div>

      {skills.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-ink-muted">
            Skills taught in this lesson
          </h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <SkillDifficultyBadge
                key={skill.id}
                className="dark:text-foreground"
                difficulty={skill.difficulty}
                title={skill.description ?? undefined}
              >
                {skill.canonicalName}
              </SkillDifficultyBadge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function LessonResources({ files }: { files: LearningFile[] }) {
  if (files.length === 0) {
    return (
      <div className="rounded-md border border-border bg-surface-pearl px-4 py-8 text-center">
        <h3 className="text-lg font-semibold leading-tight">No resources</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          No resources have been added for this lesson.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-lg font-semibold leading-tight">Lesson resources</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {files.map((file, index) => (
          <ResourceCard file={file} index={index} key={file.id} />
        ))}
      </div>
    </div>
  );
}

function ResourceCard({ file, index }: { file: LearningFile; index: number }) {
  const downloadsFile =
    file.type === "DOCUMENT" && isLocalLessonMediaUrl(file.url);
  const Icon = downloadsFile ? Download : ExternalLink;
  return (
    <a
      className={styles.resourceCard}
      href={resolveLessonMediaUrl(file.url)}
      rel="noreferrer"
      target={downloadsFile ? undefined : "_blank"}
    >
      <span aria-hidden="true" className={styles.resourceMark}>
        {mediaTypeMarks[file.type]}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold">
          {mediaTypeLabels[file.type]} {index + 1}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {downloadsFile ? "Download file" : "Opens in a new tab"}
        </span>
      </span>
      <Icon aria-hidden="true" size={16} />
    </a>
  );
}
