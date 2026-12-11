"use client";

import { useEffect, useRef, useState } from "react";
import {
  Ellipsis,
  Loader2,
  ChevronDown,
  FolderOpen,
  FileText,
  AlertCircle,
  RefreshCw,
  Upload,
  Image,
  Video,
  File,
  Music,
  FileQuestion,
} from "lucide-react";
import { LessonMediaPreview } from "./lesson-media-preview";
import { isValidUrl } from "../../utils/lesson-media";
import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import type {
  Section,
  Lesson,
  LessonFileMedia,
  MediaType,
} from "@/features/instructor/types/instructor-course";
import {
  mediaTypeLabels,
  type LessonMediaType,
} from "../../utils/lesson-media";

interface LessonDraftForm {
  description: string;
  file: File | null;
  fileMediaType: LessonMediaType | null;
  filePreviewUrl: string | null;
  mediaFilename: string;
  mediaUrl: string;
  title: string;
}

interface SectionListProps {
  sections: Section[];
  collapsedSections: Record<string, boolean>;
  onToggleSection: (sectionId: string) => void;
  onEditSection: (section: Section) => void;
  onDeleteSection: (section: Section) => void;
  onToggleSectionStatus: (section: Section) => void;
  onAddLesson: (sectionId: string) => void;
  editingSectionId: string | null;
  onSaveSection: (sectionId: string) => void;
  onCancelEditSection: () => void;
  editSectionTitle: string;
  onEditSectionTitleChange: (title: string) => void;
  editSectionDescription: string;
  onEditSectionDescriptionChange: (description: string) => void;
  canEditCourse: boolean;
  lockedMessage: string;
  // Lazy loading props
  sectionLessonsLoading: Record<string, boolean>;
  sectionLessonsError: Record<string, string>;
  onLoadSectionLessons: (sectionId: string) => void;
  onRetryLoadSectionLessons: (sectionId: string) => void;
  // Lesson form props
  lessonFormSectionId: string | null;
  lessonDraftForm: LessonDraftForm;
  setLessonDraftForm: React.Dispatch<React.SetStateAction<LessonDraftForm>>;
  creatingLessonSectionId: string | null;
  onCreateLesson: (
    event: React.FormEvent<HTMLFormElement>,
    sectionId: string,
  ) => void;
  onCloseLessonForm: () => void;
  onSelectNewLessonFile: (file: File) => void;
  // Lesson management props
  uploadedFiles: Record<string, LessonFileMedia[]>;
  editingLessonId: string | null;
  setEditingLessonId: (id: string | null) => void;
  editLessonTitle: string;
  setEditLessonTitle: (title: string) => void;
  editLessonDescription: string;
  setEditLessonDescription: (description: string) => void;
  onUpdateLesson: (sectionId: string, lessonId: string) => void;
  onToggleLesson: (sectionId: string, lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson, sectionId: string) => void;
  onMoveLesson: (
    sectionId: string,
    lessonId: string,
    direction: "up" | "down",
  ) => void;
  onAssignSkill: (sectionId: string, lesson: Lesson) => void;
  skillDialogLesson: Lesson | null;
  setSkillDialogLesson: (lesson: Lesson | null) => void;
  // Media management props
  mediaLinkForms: Record<string, { filename: string; url: string }>;
  setMediaLinkForms: React.Dispatch<
    React.SetStateAction<Record<string, { filename: string; url: string }>>
  >;
  savingMediaLinkLessonId: string | null;
  onAttachLessonMediaUrl: (sectionId: string, lesson: Lesson) => void;
  pendingUpload: {
    file: File;
    lesson: Lesson;
    mediaType: LessonMediaType;
    previewUrl: string | null;
    sectionId: string;
  } | null;
  setPendingUpload: React.Dispatch<
    React.SetStateAction<{
      file: File;
      lesson: Lesson;
      mediaType: LessonMediaType;
      previewUrl: string | null;
      sectionId: string;
    } | null>
  >;
  uploading: { lessonId: string; progressText: string } | null;
  onSelectLessonFile: (sectionId: string, lesson: Lesson, file: File) => void;
  cancelPendingUpload: () => void;
  onConfirmUploadLessonFile: () => void;
  editingFile: {
    file: LessonFileMedia;
    form: {
      cloudinaryPublicId: string;
      filename: string;
      mimeType: string;
      sizeInBytes: string;
      type: LessonMediaType;
      url: string;
    };
    lessonId: string;
    sectionId: string;
  } | null;
  setEditingFile: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      form: {
        cloudinaryPublicId: string;
        filename: string;
        mimeType: string;
        sizeInBytes: string;
        type: LessonMediaType;
        url: string;
      };
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  savingFileEdit: boolean;
  onUpdateFileMedia: () => void;
  fileToDelete: {
    file: LessonFileMedia;
    lessonId: string;
    sectionId: string;
  } | null;
  setFileToDelete: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  deletingFile: boolean;
  onConfirmDeleteFileMedia: () => void;
}

const fieldClasses =
  "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-base font-normal focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

function getDefaultMediaLinkForm() {
  return { filename: "", url: "" };
}

export function SectionList({
  sections,
  collapsedSections,
  onToggleSection,
  onEditSection,
  onDeleteSection,
  onToggleSectionStatus,
  onAddLesson,
  editingSectionId,
  onSaveSection,
  onCancelEditSection,
  editSectionTitle,
  onEditSectionTitleChange,
  editSectionDescription,
  onEditSectionDescriptionChange,
  canEditCourse,
  lockedMessage,
  sectionLessonsLoading,
  sectionLessonsError,
  onLoadSectionLessons,
  onRetryLoadSectionLessons,
  // Lesson form
  lessonFormSectionId,
  lessonDraftForm,
  setLessonDraftForm,
  creatingLessonSectionId,
  onCreateLesson,
  onCloseLessonForm,
  onSelectNewLessonFile,
  // Lesson management
  uploadedFiles,
  editingLessonId,
  setEditingLessonId,
  editLessonTitle,
  setEditLessonTitle,
  editLessonDescription,
  setEditLessonDescription,
  onUpdateLesson,
  onToggleLesson,
  onDeleteLesson,
  onMoveLesson,
  onAssignSkill,
  skillDialogLesson,
  setSkillDialogLesson,
  mediaLinkForms,
  setMediaLinkForms,
  savingMediaLinkLessonId,
  onAttachLessonMediaUrl,
  pendingUpload,
  setPendingUpload,
  uploading,
  onSelectLessonFile,
  cancelPendingUpload,
  onConfirmUploadLessonFile,
  editingFile,
  setEditingFile,
  savingFileEdit,
  onUpdateFileMedia,
  fileToDelete,
  setFileToDelete,
  deletingFile,
  onConfirmDeleteFileMedia,
}: SectionListProps) {
  if (sections.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card px-5 py-8 text-center">
        <p className="text-lg font-semibold">No sections yet</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Create your first section to start structuring this course.
        </p>
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      {sections.map((section, sectionIndex) => (
        <SectionItem
          key={section.id}
          section={section}
          sectionIndex={sectionIndex}
          isCollapsed={collapsedSections[section.id] ?? false}
          isEditing={editingSectionId === section.id}
          canEditCourse={canEditCourse}
          lockedMessage={lockedMessage}
          onToggleCollapse={onToggleSection}
          onEdit={onEditSection}
          onDelete={onDeleteSection}
          onToggleStatus={onToggleSectionStatus}
          onAddLesson={onAddLesson}
          onSave={onSaveSection}
          onCancel={onCancelEditSection}
          editTitle={editSectionTitle}
          onEditTitleChange={onEditSectionTitleChange}
          editDescription={editSectionDescription}
          onEditDescriptionChange={onEditSectionDescriptionChange}
          // Lazy loading
          isLoadingLessons={sectionLessonsLoading[section.id] ?? false}
          lessonsError={sectionLessonsError[section.id]}
          hasLessonsLoaded={!!section.lessons}
          onLoadLessons={onLoadSectionLessons}
          onRetryLoadLessons={onRetryLoadSectionLessons}
          // Lesson form
          lessonFormSectionId={lessonFormSectionId}
          lessonDraftForm={lessonDraftForm}
          setLessonDraftForm={setLessonDraftForm}
          creatingLessonSectionId={creatingLessonSectionId}
          onCreateLesson={onCreateLesson}
          onCloseLessonForm={onCloseLessonForm}
          onSelectNewLessonFile={onSelectNewLessonFile}
          // Lesson management
          uploadedFiles={uploadedFiles}
          editingLessonId={editingLessonId}
          setEditingLessonId={setEditingLessonId}
          editLessonTitle={editLessonTitle}
          setEditLessonTitle={setEditLessonTitle}
          editLessonDescription={editLessonDescription}
          setEditLessonDescription={setEditLessonDescription}
          onUpdateLesson={onUpdateLesson}
          onToggleLesson={onToggleLesson}
          onDeleteLesson={onDeleteLesson}
          onMoveLesson={onMoveLesson}
          onAssignSkill={onAssignSkill}
          skillDialogLesson={skillDialogLesson}
          setSkillDialogLesson={setSkillDialogLesson}
          // Media management
          mediaLinkForms={mediaLinkForms}
          setMediaLinkForms={setMediaLinkForms}
          savingMediaLinkLessonId={savingMediaLinkLessonId}
          onAttachLessonMediaUrl={onAttachLessonMediaUrl}
          pendingUpload={pendingUpload}
          setPendingUpload={setPendingUpload}
          uploading={uploading}
          onSelectLessonFile={onSelectLessonFile}
          cancelPendingUpload={cancelPendingUpload}
          onConfirmUploadLessonFile={onConfirmUploadLessonFile}
          editingFile={editingFile}
          setEditingFile={setEditingFile}
          savingFileEdit={savingFileEdit}
          onUpdateFileMedia={onUpdateFileMedia}
          fileToDelete={fileToDelete}
          setFileToDelete={setFileToDelete}
          deletingFile={deletingFile}
          onConfirmDeleteFileMedia={onConfirmDeleteFileMedia}
        />
      ))}
    </div>
  );
}

function SectionItem({
  section,
  sectionIndex,
  isCollapsed,
  isEditing,
  canEditCourse,
  lockedMessage,
  onToggleCollapse,
  onEdit,
  onDelete,
  onToggleStatus,
  onAddLesson,
  onSave,
  onCancel,
  editTitle,
  onEditTitleChange,
  editDescription,
  onEditDescriptionChange,
  isLoadingLessons,
  lessonsError,
  hasLessonsLoaded,
  onLoadLessons,
  onRetryLoadLessons,
  // Lesson form
  lessonFormSectionId,
  lessonDraftForm,
  setLessonDraftForm,
  creatingLessonSectionId,
  onCreateLesson,
  onCloseLessonForm,
  onSelectNewLessonFile,
  // Lesson management
  uploadedFiles,
  editingLessonId,
  setEditingLessonId,
  editLessonTitle,
  setEditLessonTitle,
  editLessonDescription,
  setEditLessonDescription,
  onUpdateLesson,
  onToggleLesson,
  onDeleteLesson,
  onMoveLesson,
  onAssignSkill,
  skillDialogLesson,
  setSkillDialogLesson,
  mediaLinkForms,
  setMediaLinkForms,
  savingMediaLinkLessonId,
  onAttachLessonMediaUrl,
  pendingUpload,
  setPendingUpload,
  uploading,
  onSelectLessonFile,
  cancelPendingUpload,
  onConfirmUploadLessonFile,
  editingFile,
  setEditingFile,
  savingFileEdit,
  onUpdateFileMedia,
  fileToDelete,
  setFileToDelete,
  deletingFile,
  onConfirmDeleteFileMedia,
}: {
  section: Section;
  sectionIndex: number;
  isCollapsed: boolean;
  isEditing: boolean;
  canEditCourse: boolean;
  lockedMessage: string;
  onToggleCollapse: (sectionId: string) => void;
  onEdit: (section: Section) => void;
  onDelete: (section: Section) => void;
  onToggleStatus: (section: Section) => void;
  onAddLesson: (sectionId: string) => void;
  onSave: (sectionId: string) => void;
  onCancel: () => void;
  editTitle: string;
  onEditTitleChange: (title: string) => void;
  editDescription: string;
  onEditDescriptionChange: (description: string) => void;
  isLoadingLessons: boolean;
  lessonsError: string | undefined;
  hasLessonsLoaded: boolean;
  onLoadLessons: (sectionId: string) => void;
  onRetryLoadLessons: (sectionId: string) => void;
  // Lesson form
  lessonFormSectionId: string | null;
  lessonDraftForm: LessonDraftForm;
  setLessonDraftForm: React.Dispatch<React.SetStateAction<LessonDraftForm>>;
  creatingLessonSectionId: string | null;
  onCreateLesson: (
    event: React.FormEvent<HTMLFormElement>,
    sectionId: string,
  ) => void;
  onCloseLessonForm: () => void;
  onSelectNewLessonFile: (file: File) => void;
  // Lesson management
  uploadedFiles: Record<string, LessonFileMedia[]>;
  editingLessonId: string | null;
  setEditingLessonId: (id: string | null) => void;
  editLessonTitle: string;
  setEditLessonTitle: (title: string) => void;
  editLessonDescription: string;
  setEditLessonDescription: (description: string) => void;
  onUpdateLesson: (sectionId: string, lessonId: string) => void;
  onToggleLesson: (sectionId: string, lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson, sectionId: string) => void;
  onMoveLesson: (
    sectionId: string,
    lessonId: string,
    direction: "up" | "down",
  ) => void;
  onAssignSkill: (sectionId: string, lesson: Lesson) => void;
  skillDialogLesson: Lesson | null;
  setSkillDialogLesson: (lesson: Lesson | null) => void;
  mediaLinkForms: Record<string, { filename: string; url: string }>;
  setMediaLinkForms: React.Dispatch<
    React.SetStateAction<Record<string, { filename: string; url: string }>>
  >;
  savingMediaLinkLessonId: string | null;
  onAttachLessonMediaUrl: (sectionId: string, lesson: Lesson) => void;
  pendingUpload: {
    file: File;
    lesson: Lesson;
    mediaType: LessonMediaType;
    previewUrl: string | null;
    sectionId: string;
  } | null;
  setPendingUpload: React.Dispatch<
    React.SetStateAction<{
      file: File;
      lesson: Lesson;
      mediaType: LessonMediaType;
      previewUrl: string | null;
      sectionId: string;
    } | null>
  >;
  uploading: { lessonId: string; progressText: string } | null;
  onSelectLessonFile: (sectionId: string, lesson: Lesson, file: File) => void;
  cancelPendingUpload: () => void;
  onConfirmUploadLessonFile: () => void;
  editingFile: {
    file: LessonFileMedia;
    form: {
      cloudinaryPublicId: string;
      filename: string;
      mimeType: string;
      sizeInBytes: string;
      type: LessonMediaType;
      url: string;
    };
    lessonId: string;
    sectionId: string;
  } | null;
  setEditingFile: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      form: {
        cloudinaryPublicId: string;
        filename: string;
        mimeType: string;
        sizeInBytes: string;
        type: LessonMediaType;
        url: string;
      };
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  savingFileEdit: boolean;
  onUpdateFileMedia: () => void;
  fileToDelete: {
    file: LessonFileMedia;
    lessonId: string;
    sectionId: string;
  } | null;
  setFileToDelete: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  deletingFile: boolean;
  onConfirmDeleteFileMedia: () => void;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border">
      <div
        className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-t-xl px-2 py-1.5 sm:px-3 ${section.isActive ? "bg-muted" : "bg-warning/10"} ${isCollapsed ? "rounded-b-xl" : ""}`}
      >
        <div className="min-w-0">
          {isEditing ? (
            <div className="grid gap-3">
              <label className="grid gap-1 text-sm font-medium">
                Section title
                <input
                  className={fieldClasses}
                  onChange={(event) => onEditTitleChange(event.target.value)}
                  value={editTitle}
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Description (optional)
                <textarea
                  className={fieldClasses}
                  onChange={(event) =>
                    onEditDescriptionChange(event.target.value)
                  }
                  rows={2}
                  value={editDescription}
                />
              </label>
              <div className="flex gap-2">
                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={() => onSave(section.id)}
                  type="button"
                >
                  Save
                </button>
                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={onCancel}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <h3 className="text-base font-semibold">
              <button
                aria-label={`${isCollapsed ? "Expand" : "Collapse"} section: ${section.title}`}
                aria-controls={`section-panel-${section.id}`}
                aria-expanded={!isCollapsed}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-card/60 focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => onToggleCollapse(section.id)}
                type="button"
              >
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 shrink-0 text-primary ${isCollapsed ? "" : "rotate-180"}`}
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  Section {sectionIndex + 1}: {section.title}
                  {!section.isActive ? (
                    <>
                      {" "}
                      <DisabledLabel />
                    </>
                  ) : null}
                </span>
              </button>
            </h3>
          )}
        </div>
        {!isEditing && canEditCourse ? (
          <RowActions label={`Actions for section ${section.title}`}>
            <Action onClick={() => onEdit(section)}>Edit section</Action>
            <Action
              onClick={() => {
                if (isCollapsed) onToggleCollapse(section.id);
                onAddLesson(section.id);
              }}
            >
              Add lesson
            </Action>
            <Action onClick={() => onToggleStatus(section)}>
              {section.isActive ? "Disable" : "Enable"}
            </Action>
            <Action danger onClick={() => onDelete(section)}>
              Delete section
            </Action>
          </RowActions>
        ) : null}
      </div>
      {!isCollapsed ? (
        <div
          className="min-w-0 border-t border-border px-3 py-2 sm:pl-7"
          id={`section-panel-${section.id}`}
        >
          {section.description && !isEditing ? (
            <Description text={section.description} />
          ) : null}
          <SectionLessons
            section={section}
            sectionIndex={sectionIndex}
            canEditCourse={canEditCourse}
            lockedMessage={lockedMessage}
            onAddLesson={onAddLesson}
            isLoadingLessons={isLoadingLessons}
            lessonsError={lessonsError}
            hasLessonsLoaded={hasLessonsLoaded}
            onLoadLessons={onLoadLessons}
            onRetryLoadLessons={onRetryLoadLessons}
            // Lesson form
            lessonFormSectionId={lessonFormSectionId}
            lessonDraftForm={lessonDraftForm}
            setLessonDraftForm={setLessonDraftForm}
            creatingLessonSectionId={creatingLessonSectionId}
            onCreateLesson={onCreateLesson}
            onCloseLessonForm={onCloseLessonForm}
            onSelectNewLessonFile={onSelectNewLessonFile}
            // Lesson management
            uploadedFiles={uploadedFiles}
            editingLessonId={editingLessonId}
            setEditingLessonId={setEditingLessonId}
            editLessonTitle={editLessonTitle}
            setEditLessonTitle={setEditLessonTitle}
            editLessonDescription={editLessonDescription}
            setEditLessonDescription={setEditLessonDescription}
            onUpdateLesson={onUpdateLesson}
            onToggleLesson={onToggleLesson}
            onDeleteLesson={onDeleteLesson}
            onMoveLesson={onMoveLesson}
            onAssignSkill={onAssignSkill}
            skillDialogLesson={skillDialogLesson}
            setSkillDialogLesson={setSkillDialogLesson}
            // Media management
            mediaLinkForms={mediaLinkForms}
            setMediaLinkForms={setMediaLinkForms}
            savingMediaLinkLessonId={savingMediaLinkLessonId}
            onAttachLessonMediaUrl={onAttachLessonMediaUrl}
            pendingUpload={pendingUpload}
            setPendingUpload={setPendingUpload}
            uploading={uploading}
            onSelectLessonFile={onSelectLessonFile}
            cancelPendingUpload={cancelPendingUpload}
            onConfirmUploadLessonFile={onConfirmUploadLessonFile}
            editingFile={editingFile}
            setEditingFile={setEditingFile}
            savingFileEdit={savingFileEdit}
            onUpdateFileMedia={onUpdateFileMedia}
            fileToDelete={fileToDelete}
            setFileToDelete={setFileToDelete}
            deletingFile={deletingFile}
            onConfirmDeleteFileMedia={onConfirmDeleteFileMedia}
          />
        </div>
      ) : (
        <div hidden id={`section-panel-${section.id}`} />
      )}
    </section>
  );
}

function SectionLessons({
  section,
  sectionIndex,
  canEditCourse,
  lockedMessage,
  onAddLesson,
  isLoadingLessons,
  lessonsError,
  hasLessonsLoaded,
  onLoadLessons,
  onRetryLoadLessons,
  // Lesson form
  lessonFormSectionId,
  lessonDraftForm,
  setLessonDraftForm,
  creatingLessonSectionId,
  onCreateLesson,
  onCloseLessonForm,
  onSelectNewLessonFile,
  // Lesson management
  uploadedFiles,
  editingLessonId,
  setEditingLessonId,
  editLessonTitle,
  setEditLessonTitle,
  editLessonDescription,
  setEditLessonDescription,
  onUpdateLesson,
  onToggleLesson,
  onDeleteLesson,
  onMoveLesson,
  onAssignSkill,
  skillDialogLesson,
  setSkillDialogLesson,
  mediaLinkForms,
  setMediaLinkForms,
  savingMediaLinkLessonId,
  onAttachLessonMediaUrl,
  pendingUpload,
  setPendingUpload,
  uploading,
  onSelectLessonFile,
  cancelPendingUpload,
  onConfirmUploadLessonFile,
  editingFile,
  setEditingFile,
  savingFileEdit,
  onUpdateFileMedia,
  fileToDelete,
  setFileToDelete,
  deletingFile,
  onConfirmDeleteFileMedia,
}: {
  section: Section;
  sectionIndex: number;
  canEditCourse: boolean;
  lockedMessage: string;
  onAddLesson: (sectionId: string) => void;
  isLoadingLessons: boolean;
  lessonsError: string | undefined;
  hasLessonsLoaded: boolean;
  onLoadLessons: (sectionId: string) => void;
  onRetryLoadLessons: (sectionId: string) => void;
  // Lesson form
  lessonFormSectionId: string | null;
  lessonDraftForm: LessonDraftForm;
  setLessonDraftForm: React.Dispatch<React.SetStateAction<LessonDraftForm>>;
  creatingLessonSectionId: string | null;
  onCreateLesson: (
    event: React.FormEvent<HTMLFormElement>,
    sectionId: string,
  ) => void;
  onCloseLessonForm: () => void;
  onSelectNewLessonFile: (file: File) => void;
  // Lesson management
  uploadedFiles: Record<string, LessonFileMedia[]>;
  editingLessonId: string | null;
  setEditingLessonId: (id: string | null) => void;
  editLessonTitle: string;
  setEditLessonTitle: (title: string) => void;
  editLessonDescription: string;
  setEditLessonDescription: (description: string) => void;
  onUpdateLesson: (sectionId: string, lessonId: string) => void;
  onToggleLesson: (sectionId: string, lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson, sectionId: string) => void;
  onMoveLesson: (
    sectionId: string,
    lessonId: string,
    direction: "up" | "down",
  ) => void;
  onAssignSkill: (sectionId: string, lesson: Lesson) => void;
  skillDialogLesson: Lesson | null;
  setSkillDialogLesson: (lesson: Lesson | null) => void;
  mediaLinkForms: Record<string, { filename: string; url: string }>;
  setMediaLinkForms: React.Dispatch<
    React.SetStateAction<Record<string, { filename: string; url: string }>>
  >;
  savingMediaLinkLessonId: string | null;
  onAttachLessonMediaUrl: (sectionId: string, lesson: Lesson) => void;
  pendingUpload: {
    file: File;
    lesson: Lesson;
    mediaType: LessonMediaType;
    previewUrl: string | null;
    sectionId: string;
  } | null;
  setPendingUpload: React.Dispatch<
    React.SetStateAction<{
      file: File;
      lesson: Lesson;
      mediaType: LessonMediaType;
      previewUrl: string | null;
      sectionId: string;
    } | null>
  >;
  uploading: { lessonId: string; progressText: string } | null;
  onSelectLessonFile: (sectionId: string, lesson: Lesson, file: File) => void;
  cancelPendingUpload: () => void;
  onConfirmUploadLessonFile: () => void;
  editingFile: {
    file: LessonFileMedia;
    form: {
      cloudinaryPublicId: string;
      filename: string;
      mimeType: string;
      sizeInBytes: string;
      type: LessonMediaType;
      url: string;
    };
    lessonId: string;
    sectionId: string;
  } | null;
  setEditingFile: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      form: {
        cloudinaryPublicId: string;
        filename: string;
        mimeType: string;
        sizeInBytes: string;
        type: LessonMediaType;
        url: string;
      };
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  savingFileEdit: boolean;
  onUpdateFileMedia: () => void;
  fileToDelete: {
    file: LessonFileMedia;
    lessonId: string;
    sectionId: string;
  } | null;
  setFileToDelete: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  deletingFile: boolean;
  onConfirmDeleteFileMedia: () => void;
}) {
  useEffect(() => {
    if (!hasLessonsLoaded && !isLoadingLessons && !lessonsError)
      onLoadLessons(section.id);
  }, [
    hasLessonsLoaded,
    isLoadingLessons,
    lessonsError,
    onLoadLessons,
    section.id,
  ]);

  // Show loading state
  if (isLoadingLessons) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          <span>Loading lessons...</span>
        </div>
      </div>
    );
  }

  // Show error state with retry
  if (lessonsError && !hasLessonsLoaded) {
    return (
      <div className="rounded-md border border-danger/20 bg-danger/5 p-4">
        <div className="flex items-center gap-2 text-danger mb-2">
          <AlertCircle className="size-5" />
          <span className="font-semibold">Failed to load lessons</span>
        </div>
        <p className="text-sm text-muted-foreground mb-3">{lessonsError}</p>
        <button
          className="inline-flex items-center gap-2 min-h-11 rounded-full border border-primary bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={() => onRetryLoadLessons(section.id)}
          type="button"
        >
          <RefreshCw className="size-4" />
          Retry
        </button>
      </div>
    );
  }

  // Not loaded yet - show Load Lessons button
  if (!hasLessonsLoaded) {
    return (
      <div className="flex items-center">
        <button
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={() => onLoadLessons(section.id)}
          type="button"
        >
          <FolderOpen className="size-4" />
          Load Lessons
        </button>
      </div>
    );
  }

  // Lessons loaded - render them
  const isLessonFormOpen = lessonFormSectionId === section.id;

  if (!section.lessons || section.lessons.length === 0) {
    if (isLessonFormOpen) {
      return (
        <LessonForm
          sectionId={section.id}
          canEditCourse={canEditCourse}
          lockedMessage={lockedMessage}
          lessonDraftForm={lessonDraftForm}
          setLessonDraftForm={setLessonDraftForm}
          creatingLessonSectionId={creatingLessonSectionId}
          onCreateLesson={onCreateLesson}
          onCloseLessonForm={onCloseLessonForm}
          onSelectNewLessonFile={onSelectNewLessonFile}
        />
      );
    }
    return (
      <>
        <p className="text-sm text-muted-foreground">
          No lessons in this section yet.
        </p>
        <button
          className="mt-4 inline-flex items-center justify-center min-h-11 rounded-md border border-dashed border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!canEditCourse}
          onClick={() => onAddLesson(section.id)}
          type="button"
        >
          <FileText className="size-4 mr-2" />
          Add Lesson
        </button>
      </>
    );
  }

  return (
    <>
      {lessonsError ? (
        <div
          className="flex flex-wrap items-center gap-2 py-2 text-sm text-danger"
          role="alert"
        >
          {lessonsError}
          <MiniButton
            label="Retry"
            onClick={() => onRetryLoadLessons(section.id)}
          />
        </div>
      ) : null}
      <ol className="divide-y divide-border border-l border-border pl-3 sm:pl-4">
        {section.lessons?.map((lesson, lessonIndex) => (
          <LessonItem
            key={lesson.id}
            lesson={lesson}
            lessonIndex={lessonIndex}
            sectionIndex={sectionIndex}
            sectionId={section.id}
            sectionLessonsCount={section.lessons?.length ?? 0}
            canEditCourse={canEditCourse}
            lockedMessage={lockedMessage}
            uploadedFiles={uploadedFiles}
            editingLessonId={editingLessonId}
            setEditingLessonId={setEditingLessonId}
            editLessonTitle={editLessonTitle}
            setEditLessonTitle={setEditLessonTitle}
            editLessonDescription={editLessonDescription}
            setEditLessonDescription={setEditLessonDescription}
            onUpdateLesson={onUpdateLesson}
            onToggleLesson={onToggleLesson}
            onDeleteLesson={onDeleteLesson}
            onMoveLesson={onMoveLesson}
            onAssignSkill={onAssignSkill}
            skillDialogLesson={skillDialogLesson}
            setSkillDialogLesson={setSkillDialogLesson}
            mediaLinkForms={mediaLinkForms}
            setMediaLinkForms={setMediaLinkForms}
            savingMediaLinkLessonId={savingMediaLinkLessonId}
            onAttachLessonMediaUrl={onAttachLessonMediaUrl}
            pendingUpload={pendingUpload}
            setPendingUpload={setPendingUpload}
            uploading={uploading}
            onSelectLessonFile={onSelectLessonFile}
            cancelPendingUpload={cancelPendingUpload}
            onConfirmUploadLessonFile={onConfirmUploadLessonFile}
            editingFile={editingFile}
            setEditingFile={setEditingFile}
            savingFileEdit={savingFileEdit}
            onUpdateFileMedia={onUpdateFileMedia}
            fileToDelete={fileToDelete}
            setFileToDelete={setFileToDelete}
            deletingFile={deletingFile}
            onConfirmDeleteFileMedia={onConfirmDeleteFileMedia}
          />
        ))}
      </ol>
      {isLessonFormOpen ? (
        <LessonForm
          sectionId={section.id}
          canEditCourse={canEditCourse}
          lockedMessage={lockedMessage}
          lessonDraftForm={lessonDraftForm}
          setLessonDraftForm={setLessonDraftForm}
          creatingLessonSectionId={creatingLessonSectionId}
          onCreateLesson={onCreateLesson}
          onCloseLessonForm={onCloseLessonForm}
          onSelectNewLessonFile={onSelectNewLessonFile}
        />
      ) : (
        <button
          className="mt-4 inline-flex items-center justify-center min-h-11 rounded-md border border-dashed border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!canEditCourse}
          onClick={() => onAddLesson(section.id)}
          type="button"
        >
          <FileText className="size-4 mr-2" />
          Add Lesson
        </button>
      )}
    </>
  );
}

function LessonItem({
  lesson,
  lessonIndex,
  sectionIndex,
  sectionId,
  sectionLessonsCount,
  canEditCourse,
  uploadedFiles,
  editingLessonId,
  setEditingLessonId,
  editLessonTitle,
  setEditLessonTitle,
  editLessonDescription,
  setEditLessonDescription,
  onUpdateLesson,
  onToggleLesson,
  onDeleteLesson,
  onMoveLesson,
  setSkillDialogLesson,
  mediaLinkForms,
  setMediaLinkForms,
  savingMediaLinkLessonId,
  onAttachLessonMediaUrl,
  uploading,
  onSelectLessonFile,
  setEditingFile,
  setFileToDelete,
}: {
  lesson: Lesson;
  lessonIndex: number;
  sectionIndex: number;
  sectionId: string;
  sectionLessonsCount: number;
  canEditCourse: boolean;
  lockedMessage: string;
  uploadedFiles: Record<string, LessonFileMedia[]>;
  editingLessonId: string | null;
  setEditingLessonId: (id: string | null) => void;
  editLessonTitle: string;
  setEditLessonTitle: (title: string) => void;
  editLessonDescription: string;
  setEditLessonDescription: (description: string) => void;
  onUpdateLesson: (sectionId: string, lessonId: string) => void;
  onToggleLesson: (sectionId: string, lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson, sectionId: string) => void;
  onMoveLesson: (
    sectionId: string,
    lessonId: string,
    direction: "up" | "down",
  ) => void;
  onAssignSkill: (sectionId: string, lesson: Lesson) => void;
  skillDialogLesson: Lesson | null;
  setSkillDialogLesson: (lesson: Lesson | null) => void;
  mediaLinkForms: Record<string, { filename: string; url: string }>;
  setMediaLinkForms: React.Dispatch<
    React.SetStateAction<Record<string, { filename: string; url: string }>>
  >;
  savingMediaLinkLessonId: string | null;
  onAttachLessonMediaUrl: (sectionId: string, lesson: Lesson) => void;
  pendingUpload: {
    file: File;
    lesson: Lesson;
    mediaType: LessonMediaType;
    previewUrl: string | null;
    sectionId: string;
  } | null;
  setPendingUpload: React.Dispatch<
    React.SetStateAction<{
      file: File;
      lesson: Lesson;
      mediaType: LessonMediaType;
      previewUrl: string | null;
      sectionId: string;
    } | null>
  >;
  uploading: { lessonId: string; progressText: string } | null;
  onSelectLessonFile: (sectionId: string, lesson: Lesson, file: File) => void;
  cancelPendingUpload: () => void;
  onConfirmUploadLessonFile: () => void;
  editingFile: {
    file: LessonFileMedia;
    form: {
      cloudinaryPublicId: string;
      filename: string;
      mimeType: string;
      sizeInBytes: string;
      type: LessonMediaType;
      url: string;
    };
    lessonId: string;
    sectionId: string;
  } | null;
  setEditingFile: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      form: {
        cloudinaryPublicId: string;
        filename: string;
        mimeType: string;
        sizeInBytes: string;
        type: LessonMediaType;
        url: string;
      };
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  savingFileEdit: boolean;
  onUpdateFileMedia: () => void;
  fileToDelete: {
    file: LessonFileMedia;
    lessonId: string;
    sectionId: string;
  } | null;
  setFileToDelete: React.Dispatch<
    React.SetStateAction<{
      file: LessonFileMedia;
      lessonId: string;
      sectionId: string;
    } | null>
  >;
  deletingFile: boolean;
  onConfirmDeleteFileMedia: () => void;
}) {
  const isEditing = editingLessonId === lesson.id;
  const [mediaOpen, setMediaOpen] = useState(false);
  const lessonFiles = uploadedFiles[lesson.id] ?? [];

  return (
    <li
      className={`min-w-0 px-1 py-2 sm:px-2 ${lesson.isActive ? "" : "bg-warning/10"}`}
    >
      {isEditing ? (
        <div className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            Lesson title
            <input
              className={fieldClasses}
              onChange={(event) => setEditLessonTitle(event.target.value)}
              value={editLessonTitle}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Description (optional)
            <textarea
              className={fieldClasses}
              onChange={(event) => setEditLessonDescription(event.target.value)}
              rows={2}
              value={editLessonDescription}
            />
          </label>
          <div className="flex gap-2">
            <MiniButton
              primary
              label="Save"
              onClick={() => onUpdateLesson(sectionId, lesson.id)}
            />
            <MiniButton
              label="Cancel"
              onClick={() => setEditingLessonId(null)}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold [overflow-wrap:anywhere]">
                {sectionIndex + 1}.{lessonIndex + 1} {lesson.title}
              </h4>
              {!lesson.isActive ? <DisabledLabel /> : null}
            </div>
            {canEditCourse ? (
              <RowActions label={`Actions for lesson ${lesson.title}`}>
                <Action
                  onClick={() => {
                    setEditLessonTitle(lesson.title);
                    setEditLessonDescription(lesson.description ?? "");
                    setEditingLessonId(lesson.id);
                  }}
                >
                  Edit lesson
                </Action>
                <Action
                  onClick={() => setSkillDialogLesson({ ...lesson, sectionId })}
                >
                  Manage skills
                </Action>
                <Action
                  disabled={lessonIndex === 0}
                  onClick={() => onMoveLesson(sectionId, lesson.id, "up")}
                >
                  Move lesson up
                </Action>
                <Action
                  disabled={lessonIndex === sectionLessonsCount - 1}
                  onClick={() => onMoveLesson(sectionId, lesson.id, "down")}
                >
                  Move lesson down
                </Action>
                <Action onClick={() => onToggleLesson(sectionId, lesson)}>
                  {lesson.isActive ? "Disable" : "Enable"}
                </Action>
                <Action
                  danger
                  onClick={() => onDeleteLesson(lesson, sectionId)}
                >
                  Delete lesson
                </Action>
              </RowActions>
            ) : null}
          </div>
          {lesson.description ? (
            <Description text={lesson.description} />
          ) : null}
          {lesson.skills?.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {lesson.skills.map((skill) => (
                <SkillDifficultyBadge
                  key={skill.id}
                  difficulty={skill.difficulty}
                  title={skill.canonicalName}
                >
                  {skill.canonicalName}
                </SkillDifficultyBadge>
              ))}
            </div>
          ) : null}
          <details
            className="mt-1 min-w-0"
            onToggle={(event) => setMediaOpen(event.currentTarget.open)}
          >
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">
              Lesson media ({lessonFiles.length})
            </summary>
            {mediaOpen ? (
              <>
                {lessonFiles.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No media attached to this lesson.
                  </p>
                ) : (
                  <ul className="grid gap-2">
                    {lessonFiles.map((file) => (
                      <li
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm"
                        key={file.id}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <MediaIcon type={file.type} />
                          <div className="min-w-0">
                            <p className="line-clamp-2 font-medium [overflow-wrap:anywhere]">
                              {file.filename || "Untitled file"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {mediaTypeLabels[file.type] ?? "File"} ·{" "}
                              {formatFileSize(file.sizeInBytes)}
                            </p>
                          </div>
                        </div>
                        {canEditCourse ? (
                          <RowActions
                            label={`Actions for ${file.filename || "media"}`}
                          >
                            <Action
                              onClick={() =>
                                setEditingFile({
                                  file,
                                  form: {
                                    cloudinaryPublicId:
                                      file.cloudinaryPublicId || "",
                                    filename: file.filename || "",
                                    mimeType: file.mimeType || "",
                                    sizeInBytes:
                                      file.sizeInBytes === undefined ||
                                      file.sizeInBytes === null
                                        ? ""
                                        : String(file.sizeInBytes),
                                    type: file.type,
                                    url: file.url || "",
                                  },
                                  lessonId: lesson.id,
                                  sectionId,
                                })
                              }
                            >
                              Edit media
                            </Action>
                            <Action
                              danger
                              onClick={() =>
                                setFileToDelete({
                                  file,
                                  lessonId: lesson.id,
                                  sectionId,
                                })
                              }
                            >
                              Remove media
                            </Action>
                          </RowActions>
                        ) : null}
                        {isValidUrl(file.url) ? (
                          <div className="col-span-full grid justify-items-start gap-2">
                            <LessonMediaPreview
                              label={file.filename || "Lesson media"}
                              type={file.type}
                              url={file.url}
                            />
                            <a
                              className="py-2 font-medium text-primary underline"
                              href={file.url}
                              rel="noreferrer"
                              target="_blank"
                            >
                              Open original
                            </a>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}

                {canEditCourse ? (
                  <div className="mt-3 grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
                    <label className="inline-flex min-h-11 w-fit cursor-pointer items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-primary hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring has-disabled:cursor-not-allowed has-disabled:text-muted-foreground sm:col-span-full">
                      <Upload aria-hidden="true" className="size-4" />
                      Upload file
                      <input
                        accept="*/*"
                        className="sr-only"
                        disabled={!canEditCourse}
                        onChange={(
                          event: React.ChangeEvent<HTMLInputElement>,
                        ) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            onSelectLessonFile(sectionId, lesson, file);
                          }
                          event.target.value = "";
                        }}
                        type="file"
                      />
                    </label>

                    <label className="grid min-w-0 gap-1 text-sm font-medium">
                      Media link
                      <input
                        className={fieldClasses}
                        onChange={(event) =>
                          setMediaLinkForms((prev) => ({
                            ...prev,
                            [lesson.id]: {
                              ...(prev[lesson.id] ?? getDefaultMediaLinkForm()),
                              url: event.target.value,
                            },
                          }))
                        }
                        placeholder="https://"
                        value={mediaLinkForms[lesson.id]?.url ?? ""}
                      />
                    </label>
                    <label className="grid min-w-0 gap-1 text-sm font-medium">
                      Filename (optional)
                      <input
                        className={fieldClasses}
                        onChange={(event) =>
                          setMediaLinkForms((prev) => ({
                            ...prev,
                            [lesson.id]: {
                              ...(prev[lesson.id] ?? getDefaultMediaLinkForm()),
                              filename: event.target.value,
                            },
                          }))
                        }
                        value={mediaLinkForms[lesson.id]?.filename ?? ""}
                      />
                    </label>
                    <MiniButton
                      disabled={
                        !canEditCourse || savingMediaLinkLessonId === lesson.id
                      }
                      primary
                      label={
                        savingMediaLinkLessonId === lesson.id
                          ? "Adding..."
                          : "Add link"
                      }
                      onClick={() => onAttachLessonMediaUrl(sectionId, lesson)}
                    />
                  </div>
                ) : null}
                {uploading?.lessonId === lesson.id ? (
                  <p className="mt-2 text-xs text-primary">
                    {uploading.progressText}
                  </p>
                ) : null}
              </>
            ) : null}
          </details>
        </>
      )}
    </li>
  );
}

function LessonForm({
  sectionId,
  lessonDraftForm,
  setLessonDraftForm,
  creatingLessonSectionId,
  onCreateLesson,
  onCloseLessonForm,
  onSelectNewLessonFile,
}: {
  sectionId: string;
  canEditCourse: boolean;
  lockedMessage: string;
  lessonDraftForm: LessonDraftForm;
  setLessonDraftForm: React.Dispatch<React.SetStateAction<LessonDraftForm>>;
  creatingLessonSectionId: string | null;
  onCreateLesson: (
    event: React.FormEvent<HTMLFormElement>,
    sectionId: string,
  ) => void;
  onCloseLessonForm: () => void;
  onSelectNewLessonFile: (file: File) => void;
}) {
  function updateLessonDraftForm(patch: Partial<LessonDraftForm>) {
    setLessonDraftForm((prev) => ({ ...prev, ...patch }));
  }

  return (
    <form
      className="mt-4 rounded-lg border border-primary/30 bg-muted p-3 sm:p-4"
      onSubmit={(event) => onCreateLesson(event, sectionId)}
    >
      <h4 className="font-semibold">New lesson</h4>
      <div className="mt-3 grid gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Lesson title
          <input
            className={fieldClasses}
            onChange={(event) =>
              updateLessonDraftForm({ title: event.target.value })
            }
            required
            value={lessonDraftForm.title}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Description (optional)
          <textarea
            className={fieldClasses}
            onChange={(event) =>
              updateLessonDraftForm({ description: event.target.value })
            }
            rows={2}
            value={lessonDraftForm.description}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Media link (optional)
          <input
            className={fieldClasses}
            onChange={(event) =>
              updateLessonDraftForm({ mediaUrl: event.target.value })
            }
            placeholder="https://"
            value={lessonDraftForm.mediaUrl}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Filename (optional)
          <input
            className={fieldClasses}
            onChange={(event) =>
              updateLessonDraftForm({ mediaFilename: event.target.value })
            }
            value={lessonDraftForm.mediaFilename}
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold text-primary [overflow-wrap:anywhere] hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
            {lessonDraftForm.file ? lessonDraftForm.file.name : "Attach a file"}
            <input
              accept="*/*"
              className="sr-only"
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                const file = event.target.files?.[0];

                if (file) {
                  onSelectNewLessonFile(file);
                }

                event.target.value = "";
              }}
              type="file"
            />
          </label>
          {lessonDraftForm.filePreviewUrl && lessonDraftForm.fileMediaType ? (
            <LessonMediaPreview
              label={lessonDraftForm.file?.name || "Selected file"}
              type={lessonDraftForm.fileMediaType}
              url={lessonDraftForm.filePreviewUrl}
            />
          ) : null}
        </div>

        <div className="flex gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={creatingLessonSectionId === sectionId}
            type="submit"
          >
            {creatingLessonSectionId === sectionId
              ? "Creating..."
              : "Create Lesson"}
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={onCloseLessonForm}
            type="button"
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}

function MediaIcon({ type }: { type: MediaType }) {
  const icons = {
    IMAGE: Image,
    VIDEO: Video,
    AUDIO: Music,
    DOCUMENT: File,
    OTHER: FileQuestion,
  };
  const Icon = icons[type] || FileQuestion;
  return <Icon className="size-4 text-muted-foreground" />;
}

function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type MiniButtonProps = {
  danger?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  primary?: boolean;
};

function MiniButton({
  danger = false,
  disabled = false,
  label,
  onClick,
  primary = false,
}: MiniButtonProps) {
  const classes = primary
    ? "border-primary bg-primary text-primary-foreground hover:bg-primary-focus"
    : danger
      ? "border-danger/40 bg-card text-danger hover:bg-danger/10"
      : "border-border bg-card text-foreground hover:border-primary hover:text-primary";

  return (
    <button
      className={`inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground ${classes}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function Description({ text }: { text: string }) {
  return (
    <details className="text-sm text-muted-foreground">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-primary">
        Description
      </summary>
      <p className="whitespace-pre-wrap pb-2 [overflow-wrap:anywhere]">
        {text}
      </p>
    </details>
  );
}

function DisabledLabel() {
  return <span className="text-xs font-semibold text-amber-900">Disabled</span>;
}

function RowActions({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (
        menu.current?.open &&
        event.target instanceof Node &&
        !menu.current.contains(event.target)
      ) {
        menu.current.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  return (
    <details
      ref={menu}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current?.open) {
          menu.current.open = false;
          menu.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        aria-label={label}
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full text-primary hover:bg-card [&::-webkit-details-marker]:hidden"
      >
        <Ellipsis aria-hidden="true" className="size-5" />
      </summary>
      <div
        className="absolute right-0 z-20 grid w-48 rounded-lg border border-border bg-card p-1 shadow-lg"
        onClick={(event) => {
          if (event.target instanceof HTMLButtonElement && menu.current)
            menu.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}

function Action({
  children,
  danger,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`min-h-11 rounded-md px-3 text-left text-sm font-medium hover:bg-muted disabled:opacity-50 ${danger ? "text-danger" : ""}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
