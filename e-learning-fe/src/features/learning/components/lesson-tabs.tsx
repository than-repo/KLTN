"use client";

import { useId, useState, type KeyboardEvent } from "react";

import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import {
  isLocalLessonMediaUrl,
  resolveLessonMediaUrl,
} from "@/lib/api/lesson-media-url";
import type {
  LearningFile,
  LearningLessonDetail,
} from "../types/learning-course";
import { mediaTypeLabels, mediaTypeMarks } from "../utils/learning-course";
import styles from "./learning-workspace.module.css";

const tabs = ["overview", "resources"] as const;
type LearningTab = (typeof tabs)[number];

type LessonTabsProps = {
  lesson: LearningLessonDetail;
};

export function LessonTabs({ lesson }: LessonTabsProps) {
  const [activeTab, setActiveTab] = useState<LearningTab>("overview");
  const tabId = useId();

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const nextTab =
      event.key === "Home"
        ? "overview"
        : event.key === "End" || activeTab === "overview"
          ? "resources"
          : "overview";
    setActiveTab(nextTab);
    event.currentTarget
      .querySelectorAll<HTMLButtonElement>("button")
      [tabs.indexOf(nextTab)]?.focus();
  }

  return (
    <section aria-label="Lesson details" className={`panel ${styles.tabCard}`}>
      <div
        aria-label="Lesson details"
        className={styles.tabList}
        onKeyDown={handleTabKey}
        role="tablist"
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            aria-controls={`${tabId}-${tab}-panel`}
            aria-selected={activeTab === tab}
            id={`${tabId}-${tab}`}
            onClick={() => setActiveTab(tab)}
            role="tab"
            tabIndex={activeTab === tab ? 0 : -1}
            type="button"
          >
            {tab === "overview"
              ? "Overview"
              : `Resources (${lesson.files.length})`}
          </button>
        ))}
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
          {tab === "overview" ? (
            <LessonOverview lesson={lesson} />
          ) : (
            <LessonResources files={lesson.files} />
          )}
        </div>
      ))}
    </section>
  );
}

function LessonOverview({ lesson }: { lesson: LearningLessonDetail }) {
  const skills = lesson.skills ?? [];

  return (
    <div className="grid gap-5">
      <div>
        <h3 className="text-lg font-semibold leading-tight">Lesson overview</h3>
        <p className="mt-3 whitespace-pre-line break-words text-base leading-7 text-muted-foreground">
          {lesson.description ??
            "Use the lesson viewer above and the resources tab to access the files for this lesson."}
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
  return (
    <a
      className="grid grid-cols-[42px_minmax(0,1fr)] gap-3 rounded-md border border-border bg-background p-3 transition-colors hover:border-primary hover:text-primary"
      href={resolveLessonMediaUrl(file.url)}
      rel="noreferrer"
      target={downloadsFile ? undefined : "_blank"}
    >
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-md border bg-muted text-sm font-semibold text-primary"
      >
        {mediaTypeMarks[file.type]}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold">
          {mediaTypeLabels[file.type]} {index + 1}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {downloadsFile ? "Downloads the file" : "Opens in a new tab"}
        </span>
      </span>
    </a>
  );
}
