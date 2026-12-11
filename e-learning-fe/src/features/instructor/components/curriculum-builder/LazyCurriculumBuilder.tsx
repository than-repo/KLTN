"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { CourseImage } from "@/features/courses/components/course-image";
import { Toast } from "@/components/ui/toast";
import { AssignSkillToLessonDialog } from "../../components/assign-skill-to-lesson-dialog";
import { isCourseEditable } from "../../utils/course-status";
import { getErrorMessage } from "../../utils/instructor-format";
import { InstructorModal } from "../../components/instructor-modal";
import type {
  InstructorCourse,
  Lesson,
  LessonFileMedia,
  MediaType,
  Section,
  Skill,
} from "../../types/instructor-course";
import { SectionList } from "./SectionList";
import { LessonMediaPreview } from "./lesson-media-preview";
import {
  createInstructorCourseSection,
  deleteInstructorCourseSection,
  getInstructorCourse,
  getInstructorCourseSections,
  updateInstructorCourseSection,
  updateInstructorCourseSectionStatus,
} from "../../api/instructor-course-api";
import {
  createInstructorCourseLesson,
  deleteInstructorCourseLesson,
  getInstructorCourseLessons,
  reorderInstructorCourseLessons,
  updateInstructorCourseLesson,
} from "../../api/instructor-lesson-api";
import {
  attachInstructorSkillToLesson,
  detachInstructorSkillFromLesson,
  getInstructorCourseSkills,
} from "../../api/instructor-skill-api";
import {
  createInstructorLessonFile,
  deleteInstructorLessonFile,
  getInstructorLessonFiles,
  getUploadSignature,
  updateInstructorLessonFile,
} from "../../api/instructor-lesson-file-api";
import {
  getCloudinaryResourceType,
  getFilenameFromUrl,
  getMediaTypeFromFile,
  inferMediaTypeFromUrl,
  isValidUrl,
  mediaTypeLabels,
  uploadFileToCloudinary,
  type LessonMediaType,
} from "../../utils/lesson-media";

const fieldClasses =
  "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-base font-normal focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

type UploadingState = {
  lessonId: string;
  progressText: string;
} | null;

type PendingUpload = {
  file: File;
  lesson: Lesson;
  mediaType: LessonMediaType;
  previewUrl: string | null;
  sectionId: string;
} | null;

type MediaLinkForm = {
  filename: string;
  url: string;
};

type LessonDraftForm = {
  description: string;
  file: File | null;
  fileMediaType: LessonMediaType | null;
  filePreviewUrl: string | null;
  mediaFilename: string;
  mediaUrl: string;
  title: string;
};

type FileEditState = {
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

type FileDeleteState = {
  file: LessonFileMedia;
  lessonId: string;
  sectionId: string;
} | null;

function getDefaultMediaLinkForm(): MediaLinkForm {
  return { filename: "", url: "" };
}

function getDefaultLessonDraftForm(): LessonDraftForm {
  return {
    description: "",
    file: null,
    fileMediaType: null,
    filePreviewUrl: null,
    mediaFilename: "",
    mediaUrl: "",
    title: "",
  };
}

export function LazyCurriculumBuilder() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;
  const { accessToken, status } = useAuth();

  const [course, setCourse] = useState<InstructorCourse | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<
    Record<string, LessonFileMedia[]>
  >({});
  const pendingSectionLoads = useRef(new Set<string>());
  const [sectionLessonsLoading, setSectionLessonsLoading] = useState<
    Record<string, boolean>
  >({});
  const [sectionLessonsError, setSectionLessonsError] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<UploadingState>(null);
  const [pendingUpload, setPendingUpload] = useState<PendingUpload>(null);

  const [mediaLinkForms, setMediaLinkForms] = useState<
    Record<string, MediaLinkForm>
  >({});
  const [savingMediaLinkLessonId, setSavingMediaLinkLessonId] = useState<
    string | null
  >(null);

  const [editingFile, setEditingFile] = useState<FileEditState>(null);
  const [savingFileEdit, setSavingFileEdit] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<FileDeleteState>(null);
  const [deletingFile, setDeletingFile] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [sectionTitle, setSectionTitle] = useState("");
  const [sectionDescription, setSectionDescription] = useState("");
  const [creatingSection, setCreatingSection] = useState(false);

  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >({});

  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editSectionTitle, setEditSectionTitle] = useState("");
  const [editSectionDescription, setEditSectionDescription] = useState("");

  const [lessonFormSectionId, setLessonFormSectionId] = useState<string | null>(
    null,
  );
  const [lessonDraftForm, setLessonDraftForm] = useState<LessonDraftForm>(
    getDefaultLessonDraftForm(),
  );
  const [creatingLessonSectionId, setCreatingLessonSectionId] = useState<
    string | null
  >(null);

  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editLessonTitle, setEditLessonTitle] = useState("");
  const [editLessonDescription, setEditLessonDescription] = useState("");
  const [skillDialogLesson, setSkillDialogLesson] = useState<Lesson | null>(
    null,
  );
  const [allCourseSkills, setAllCourseSkills] = useState<Skill[]>([]);

  const [sectionToDelete, setSectionToDelete] = useState<Section | null>(null);
  const [lessonToDelete, setLessonToDelete] = useState<{
    lesson: Lesson;
    sectionId: string;
  } | null>(null);

  const canEditCourse = isCourseEditable(course?.status);
  const lockedMessage =
    "This course is locked because it is under review, approved, or published.";

  const curriculumSummary = useMemo(() => {
    const totalSections = sections.length;
    const totalLessons = sections.reduce(
      (sum, section) => sum + (section.lessons?.length ?? 0),
      0,
    );
    const activeSections = sections.filter(
      (section) => section.isActive,
    ).length;
    const totalMedia = sections.reduce(
      (sum, section) =>
        sum +
        (section.lessons ?? []).reduce(
          (count, lesson) => count + (uploadedFiles[lesson.id]?.length ?? 0),
          0,
        ),
      0,
    );

    return {
      activeSections,
      inactiveSections: totalSections - activeSections,
      totalLessons,
      totalMedia,
      totalSections,
    };
  }, [sections, uploadedFiles]);

  function showSuccess(message: string) {
    setError("");
    setSuccessMessage(message);
  }

  function showError(message: string) {
    setSuccessMessage("");
    setError(message);
  }

  function ensureCourseEditable() {
    if (canEditCourse) return true;
    showError(lockedMessage);
    return false;
  }

  function toggleSectionCollapse(sectionId: string) {
    const isCurrentlyCollapsed = collapsedSections[sectionId] ?? false;
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !isCurrentlyCollapsed,
    }));
  }

  const applySections = useCallback((sectionList: Section[]) => {
    setSections(
      sectionList.map((section) => ({ ...section, lessons: undefined })),
    );
    setCollapsedSections(
      Object.fromEntries(
        sectionList.map((section, index) => [section.id, index > 0]),
      ),
    );
  }, []);

  async function loadSections() {
    if (!accessToken) return;

    try {
      const sectionList = await getInstructorCourseSections(
        courseId,
        { limit: 100 },
        accessToken,
      );
      applySections(sectionList);
    } catch (loadError) {
      showError(getErrorMessage(loadError, "Failed to load curriculum."));
    }
  }

  async function loadSectionLessons(sectionId: string, force = false) {
    if (!accessToken) return;
    if (pendingSectionLoads.current.has(sectionId)) return;

    const section = sections.find((s) => s.id === sectionId);
    if (!force && section?.lessons) return;

    pendingSectionLoads.current.add(sectionId);
    setSectionLessonsLoading((prev) => ({ ...prev, [sectionId]: true }));
    setSectionLessonsError((prev) => ({ ...prev, [sectionId]: "" }));

    try {
      const lessons = await getInstructorCourseLessons(
        courseId,
        sectionId,
        { limit: 100, sortDirection: "asc", sortField: "lessonIndex" },
        accessToken,
      );

      const files = await Promise.allSettled(
        lessons.map(({ id }) =>
          getInstructorLessonFiles(
            courseId,
            sectionId,
            id,
            {
              limit: 100,
              page: 1,
              sortDirection: "desc",
              sortField: "createdAt",
            },
            accessToken,
          ),
        ),
      );
      const loadedFiles = Object.fromEntries(
        files.flatMap((result, index) =>
          result.status === "fulfilled"
            ? [[lessons[index].id, result.value]]
            : [],
        ),
      );
      if (files.some((result) => result.status === "rejected")) {
        setSectionLessonsError((prev) => ({
          ...prev,
          [sectionId]: "Some media could not be loaded.",
        }));
      }

      setUploadedFiles((current) => ({ ...current, ...loadedFiles }));
      setSections((prev) =>
        prev.map((s) => (s.id === sectionId ? { ...s, lessons } : s)),
      );
    } catch (loadError) {
      setSectionLessonsError((prev) => ({
        ...prev,
        [sectionId]: getErrorMessage(loadError, "Failed to load lessons."),
      }));
    } finally {
      pendingSectionLoads.current.delete(sectionId);
      setSectionLessonsLoading((prev) => ({ ...prev, [sectionId]: false }));
    }
  }

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return;

    let active = true;
    Promise.allSettled([
      getInstructorCourse(courseId, accessToken),
      getInstructorCourseSections(courseId, { limit: 100 }, accessToken),
      getInstructorCourseSkills(courseId, accessToken),
    ]).then(([coursesResult, sectionsResult, skillsResult]) => {
      if (!active) return;

      if (coursesResult.status === "fulfilled") {
        setCourse(coursesResult.value);
      } else {
        setCourse(null);
      }
      if (sectionsResult.status === "fulfilled") {
        applySections(sectionsResult.value);
      } else {
        setSuccessMessage("");
        setError(
          getErrorMessage(sectionsResult.reason, "Failed to load curriculum."),
        );
      }
      if (skillsResult.status === "fulfilled") {
        setAllCourseSkills(skillsResult.value);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [accessToken, applySections, courseId, status]);

  async function handleCreateSection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ensureCourseEditable() || !accessToken) return;
    if (!sectionTitle.trim()) {
      showError("Section title is required.");
      return;
    }

    try {
      setCreatingSection(true);
      setError("");
      setSuccessMessage("");

      const createdSection = await createInstructorCourseSection(
        courseId,
        {
          description: sectionDescription.trim() || undefined,
          title: sectionTitle.trim(),
        },
        accessToken,
      );

      setSections((prev) =>
        [...prev, { ...createdSection, lessons: [] }].sort(
          (a, b) => a.sectionIndex - b.sectionIndex,
        ),
      );
      setCollapsedSections((prev) => ({ ...prev, [createdSection.id]: false }));
      setSectionTitle("");
      setSectionDescription("");
      setSectionModalOpen(false);
      showSuccess("Section created successfully.");
    } catch (createError) {
      showError(getErrorMessage(createError, "Failed to create section."));
    } finally {
      setCreatingSection(false);
    }
  }

  function startEditSection(section: Section) {
    if (!ensureCourseEditable()) return;
    setEditingSectionId(section.id);
    setEditSectionTitle(section.title);
    setEditSectionDescription(section.description ?? "");
  }

  async function handleUpdateSection(sectionId: string) {
    if (!ensureCourseEditable() || !accessToken) return;

    try {
      setError("");
      setSuccessMessage("");

      await updateInstructorCourseSection(
        courseId,
        sectionId,
        {
          description: editSectionDescription || null,
          title: editSectionTitle,
        },
        accessToken,
      );

      setEditingSectionId(null);
      showSuccess("Section updated successfully.");
      await loadSections();
    } catch (updateError) {
      showError(getErrorMessage(updateError, "Failed to update section."));
    }
  }

  async function confirmDeleteSection() {
    if (!sectionToDelete || !accessToken) return;
    if (!ensureCourseEditable()) return;

    try {
      setError("");
      setSuccessMessage("");

      await deleteInstructorCourseSection(
        courseId,
        sectionToDelete.id,
        accessToken,
      );

      setSectionToDelete(null);
      showSuccess("Section deleted successfully.");
      await loadSections();
    } catch (deleteError) {
      showError(getErrorMessage(deleteError, "Failed to delete section."));
    }
  }

  async function handleToggleSection(section: Section) {
    if (!ensureCourseEditable() || !accessToken) return;

    try {
      setError("");
      setSuccessMessage("");

      await updateInstructorCourseSectionStatus(
        courseId,
        section.id,
        !section.isActive,
        accessToken,
      );

      showSuccess(
        section.isActive
          ? "Section disabled successfully."
          : "Section enabled successfully.",
      );
      await loadSections();
    } catch (toggleError) {
      showError(getErrorMessage(toggleError, "Failed to update section."));
    }
  }

  function updateLessonDraftForm(patch: Partial<LessonDraftForm>) {
    setLessonDraftForm((prev) => ({ ...prev, ...patch }));
  }

  function clearLessonDraftForm() {
    if (lessonDraftForm.filePreviewUrl) {
      URL.revokeObjectURL(lessonDraftForm.filePreviewUrl);
    }
    setLessonDraftForm(getDefaultLessonDraftForm());
  }

  function openLessonForm(sectionId: string) {
    if (!ensureCourseEditable()) return;
    clearLessonDraftForm();
    setLessonFormSectionId(sectionId);
  }

  function closeLessonForm() {
    clearLessonDraftForm();
    setLessonFormSectionId(null);
  }

  async function saveLessonFileFromFile(
    sectionId: string,
    lesson: Lesson,
    file: File,
    mediaType: LessonMediaType,
  ) {
    if (!accessToken) {
      throw new Error("Your session is not ready. Please sign in again.");
    }

    setUploading({
      lessonId: lesson.id,
      progressText: "Getting upload signature...",
    });

    const resourceType = getCloudinaryResourceType(mediaType);
    const signature = await getUploadSignature(
      {
        entityId: lesson.id,
        entityType: "lesson",
        resourceType,
        subFolder: "files",
      },
      accessToken,
    );

    setUploading({
      lessonId: lesson.id,
      progressText: "Uploading to Cloudinary...",
    });

    const cloudinaryResult = await uploadFileToCloudinary(file, signature);

    setUploading({
      lessonId: lesson.id,
      progressText: "Saving media information...",
    });

    return createInstructorLessonFile(
      courseId,
      sectionId,
      lesson.id,
      {
        cloudinaryPublicId: cloudinaryResult.public_id ?? null,
        filename: file.name,
        mimeType: file.type || null,
        sizeInBytes: file.size,
        type: mediaType,
        url: cloudinaryResult.secure_url,
      },
      accessToken,
    );
  }

  async function saveLessonFileFromUrl(
    sectionId: string,
    lesson: Lesson,
    url: string,
    filename?: string,
  ) {
    if (!accessToken) {
      throw new Error("Your session is not ready. Please sign in again.");
    }

    const type = inferMediaTypeFromUrl(url);
    const finalFilename = filename?.trim() || getFilenameFromUrl(url);

    return createInstructorLessonFile(
      courseId,
      sectionId,
      lesson.id,
      {
        cloudinaryPublicId: null,
        filename: finalFilename,
        mimeType: null,
        sizeInBytes: null,
        type,
        url,
      },
      accessToken,
    );
  }

  async function handleCreateLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!lessonFormSectionId || !accessToken) return;
    if (!ensureCourseEditable()) return;

    const title = lessonDraftForm.title.trim();
    const description = lessonDraftForm.description.trim();
    const mediaUrl = lessonDraftForm.mediaUrl.trim();
    const mediaFilename = lessonDraftForm.mediaFilename.trim();

    if (!title) {
      showError("Lesson title is required.");
      return;
    }

    if (mediaUrl && !isValidUrl(mediaUrl)) {
      showError("Media URL is invalid.");
      return;
    }

    try {
      setCreatingLessonSectionId(lessonFormSectionId);
      setError("");
      setSuccessMessage("");

      const createdLesson = await createInstructorCourseLesson(
        courseId,
        lessonFormSectionId,
        { description: description || null, title },
        accessToken,
      );

      setSections((prev) =>
        prev.map((section) =>
          section.id !== lessonFormSectionId
            ? section
            : {
                ...section,
                lessons: [
                  ...(section.lessons ?? []).filter(
                    (lesson) => lesson.id !== createdLesson.id,
                  ),
                  createdLesson,
                ].sort((a, b) => a.lessonIndex - b.lessonIndex),
              },
        ),
      );

      const savedMedia: LessonFileMedia[] = [];

      if (lessonDraftForm.file && lessonDraftForm.fileMediaType) {
        const fileMedia = await saveLessonFileFromFile(
          lessonFormSectionId,
          createdLesson,
          lessonDraftForm.file,
          lessonDraftForm.fileMediaType,
        );

        savedMedia.push(fileMedia);
      }

      if (mediaUrl) {
        const linkMedia = await saveLessonFileFromUrl(
          lessonFormSectionId,
          createdLesson,
          mediaUrl,
          mediaFilename,
        );

        savedMedia.push(linkMedia);
      }

      if (savedMedia.length) {
        setUploadedFiles((prev) => ({
          ...prev,
          [createdLesson.id]: savedMedia,
        }));
      }

      closeLessonForm();
      showSuccess(
        savedMedia.length
          ? "Lesson created and media attached successfully."
          : "Lesson created successfully.",
      );
      await loadSectionLessons(lessonFormSectionId, true);
    } catch (createError) {
      showError(getErrorMessage(createError, "Failed to create lesson."));
    } finally {
      setCreatingLessonSectionId(null);
      setUploading(null);
    }
  }

  function handleSelectNewLessonFile(file: File) {
    if (!ensureCourseEditable()) return;

    const mediaType = getMediaTypeFromFile(file);
    const previewUrl =
      mediaType === "IMAGE" || mediaType === "VIDEO"
        ? URL.createObjectURL(file)
        : null;

    if (lessonDraftForm.filePreviewUrl) {
      URL.revokeObjectURL(lessonDraftForm.filePreviewUrl);
    }

    updateLessonDraftForm({
      file,
      fileMediaType: mediaType,
      filePreviewUrl: previewUrl,
    });
  }

  async function handleUpdateLesson(sectionId: string, lessonId: string) {
    if (!ensureCourseEditable() || !accessToken) return;

    try {
      setError("");
      setSuccessMessage("");

      await updateInstructorCourseLesson(
        courseId,
        sectionId,
        lessonId,
        { description: editLessonDescription || null, title: editLessonTitle },
        accessToken,
      );

      setEditingLessonId(null);
      showSuccess("Lesson updated successfully.");
      await loadSectionLessons(sectionId, true);
    } catch (updateError) {
      showError(getErrorMessage(updateError, "Failed to update lesson."));
    }
  }

  async function handleAssignSkillToLesson(
    sectionId: string,
    lesson: Lesson,
    skill: Skill,
  ) {
    if (!ensureCourseEditable() || !accessToken) return;

    try {
      setError("");
      setSuccessMessage("");

      await attachInstructorSkillToLesson(
        courseId,
        sectionId,
        lesson.id,
        skill.id,
        accessToken,
      );

      updateLessonSkills(sectionId, lesson.id, (skills) =>
        skills.some((assigned) => assigned.id === skill.id)
          ? skills
          : [...skills, skill],
      );

      showSuccess(`Skill "${skill.canonicalName}" assigned to lesson.`);
    } catch (assignError) {
      showError(
        getErrorMessage(assignError, "Failed to assign skill to lesson."),
      );
      throw assignError;
    }
  }

  async function handleDetachSkillFromLesson(
    sectionId: string,
    lesson: Lesson,
    skill: Skill,
  ) {
    if (!ensureCourseEditable() || !accessToken) return;

    try {
      setError("");
      setSuccessMessage("");

      await detachInstructorSkillFromLesson(
        courseId,
        sectionId,
        lesson.id,
        skill.id,
        accessToken,
      );

      updateLessonSkills(sectionId, lesson.id, (skills) =>
        skills.filter((assigned) => assigned.id !== skill.id),
      );

      showSuccess(`Skill "${skill.canonicalName}" removed from lesson.`);
    } catch (detachError) {
      showError(
        getErrorMessage(detachError, "Failed to remove skill from lesson."),
      );
      throw detachError;
    }
  }

  function updateLessonSkills(
    sectionId: string,
    lessonId: string,
    update: (skills: Skill[]) => Skill[],
  ) {
    setSections((prevSections) =>
      prevSections.map((section) =>
        section.id !== sectionId
          ? section
          : {
              ...section,
              lessons: section.lessons?.map((currentLesson) =>
                currentLesson.id === lessonId
                  ? {
                      ...currentLesson,
                      skills: update(currentLesson.skills ?? []),
                    }
                  : currentLesson,
              ),
            },
      ),
    );
    setSkillDialogLesson((currentLesson) =>
      currentLesson?.id === lessonId
        ? { ...currentLesson, skills: update(currentLesson.skills ?? []) }
        : currentLesson,
    );
  }

  async function confirmDeleteLesson() {
    if (!lessonToDelete || !accessToken) return;
    if (!ensureCourseEditable()) return;

    try {
      setError("");
      setSuccessMessage("");

      await deleteInstructorCourseLesson(
        courseId,
        lessonToDelete.sectionId,
        lessonToDelete.lesson.id,
        accessToken,
      );

      setLessonToDelete(null);
      showSuccess("Lesson deleted successfully.");
      await loadSectionLessons(lessonToDelete.sectionId, true);
    } catch (deleteError) {
      showError(getErrorMessage(deleteError, "Failed to delete lesson."));
    }
  }

  async function handleToggleLesson(sectionId: string, lesson: Lesson) {
    if (!ensureCourseEditable() || !accessToken) return;

    try {
      setError("");
      setSuccessMessage("");

      await updateInstructorCourseLesson(
        courseId,
        sectionId,
        lesson.id,
        { isActive: !lesson.isActive },
        accessToken,
      );

      showSuccess(
        lesson.isActive
          ? "Lesson disabled successfully."
          : "Lesson enabled successfully.",
      );
      await loadSectionLessons(sectionId, true);
    } catch (toggleError) {
      showError(getErrorMessage(toggleError, "Failed to update lesson."));
    }
  }

  async function moveLesson(
    sectionId: string,
    lessonId: string,
    direction: "up" | "down",
  ) {
    if (!ensureCourseEditable() || !accessToken) return;

    const section = sections.find((item) => item.id === sectionId);
    if (!section?.lessons) return;

    const currentIndex = section.lessons.findIndex(
      (lesson) => lesson.id === lessonId,
    );
    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (
      currentIndex === -1 ||
      targetIndex < 0 ||
      targetIndex >= section.lessons.length
    )
      return;

    // Store previous state for potential rollback
    const previousSections = sections;

    const copied = [...section.lessons];
    const [moved] = copied.splice(currentIndex, 1);
    copied.splice(targetIndex, 0, moved);

    // Optimistically update
    setSections((prevSections) =>
      prevSections.map((s) => {
        if (s.id !== sectionId) return s;
        return { ...s, lessons: copied };
      }),
    );

    try {
      const reorderedLessons = await reorderInstructorCourseLessons(
        courseId,
        sectionId,
        copied.map((lesson) => lesson.id),
        accessToken,
      );
      setSections((currentSections) =>
        currentSections.map((currentSection) =>
          currentSection.id === sectionId
            ? { ...currentSection, lessons: reorderedLessons }
            : currentSection,
        ),
      );
      showSuccess("Lessons reordered successfully.");
    } catch (reorderError) {
      showError(getErrorMessage(reorderError, "Failed to reorder lessons."));
      // Rollback on failure
      setSections(previousSections);
    }
  }

  async function handleAttachLessonMediaUrl(sectionId: string, lesson: Lesson) {
    if (!ensureCourseEditable()) return;

    const form = mediaLinkForms[lesson.id] ?? getDefaultMediaLinkForm();
    const url = form.url.trim();

    if (!url) {
      showError("Media URL is required.");
      return;
    }

    if (!isValidUrl(url)) {
      showError("Media URL is invalid.");
      return;
    }

    try {
      setSavingMediaLinkLessonId(lesson.id);
      setError("");
      setSuccessMessage("");

      const savedMedia = await saveLessonFileFromUrl(
        sectionId,
        lesson,
        url,
        form.filename,
      );

      setUploadedFiles((prev) => ({
        ...prev,
        [lesson.id]: [savedMedia, ...(prev[lesson.id] ?? [])],
      }));

      setMediaLinkForms((prev) => ({
        ...prev,
        [lesson.id]: getDefaultMediaLinkForm(),
      }));

      showSuccess("Lesson media link added successfully.");
    } catch (attachError) {
      showError(
        getErrorMessage(attachError, "Failed to add lesson media link."),
      );
    } finally {
      setSavingMediaLinkLessonId(null);
    }
  }

  function handleSelectLessonFile(
    sectionId: string,
    lesson: Lesson,
    file: File,
  ) {
    if (!ensureCourseEditable()) return;

    const mediaType = getMediaTypeFromFile(file);
    const previewUrl =
      mediaType === "IMAGE" || mediaType === "VIDEO"
        ? URL.createObjectURL(file)
        : null;

    if (pendingUpload?.previewUrl) {
      URL.revokeObjectURL(pendingUpload.previewUrl);
    }

    setPendingUpload({ file, lesson, mediaType, previewUrl, sectionId });
    setError("");
    setSuccessMessage("");
  }

  function cancelPendingUpload() {
    if (pendingUpload?.previewUrl) {
      URL.revokeObjectURL(pendingUpload.previewUrl);
    }
    setPendingUpload(null);
  }

  async function handleConfirmUploadLessonFile() {
    if (!pendingUpload) return;
    if (!ensureCourseEditable()) return;

    const { file, lesson, mediaType, sectionId } = pendingUpload;

    try {
      setError("");
      setSuccessMessage("");

      const savedMedia = await saveLessonFileFromFile(
        sectionId,
        lesson,
        file,
        mediaType,
      );

      setUploadedFiles((prev) => ({
        ...prev,
        [lesson.id]: [savedMedia, ...(prev[lesson.id] ?? [])],
      }));

      if (pendingUpload.previewUrl) {
        URL.revokeObjectURL(pendingUpload.previewUrl);
      }

      setPendingUpload(null);
      showSuccess("Lesson media uploaded successfully.");
    } catch (uploadError) {
      showError(getErrorMessage(uploadError, "Failed to upload lesson media."));
    } finally {
      setUploading(null);
    }
  }

  function updateEditingFileForm(
    patch: Partial<NonNullable<FileEditState>["form"]>,
  ) {
    setEditingFile((prev) =>
      prev ? { ...prev, form: { ...prev.form, ...patch } } : prev,
    );
  }

  async function handleUpdateFileMedia() {
    if (!editingFile || !accessToken) return;
    if (!ensureCourseEditable()) return;

    if (!editingFile.form.url.trim()) {
      showError("File URL is required.");
      return;
    }

    if (!isValidUrl(editingFile.form.url.trim())) {
      showError("File URL is invalid.");
      return;
    }

    try {
      setSavingFileEdit(true);
      setError("");
      setSuccessMessage("");

      const updatedFile = await updateInstructorLessonFile(
        courseId,
        editingFile.sectionId,
        editingFile.lessonId,
        editingFile.file.id,
        {
          cloudinaryPublicId:
            editingFile.form.cloudinaryPublicId.trim() || null,
          filename: editingFile.form.filename.trim() || null,
          mimeType: editingFile.form.mimeType.trim() || null,
          sizeInBytes:
            editingFile.form.sizeInBytes.trim() === ""
              ? null
              : Number(editingFile.form.sizeInBytes),
          type: editingFile.form.type as MediaType,
          url: editingFile.form.url.trim(),
        },
        accessToken,
      );

      setUploadedFiles((prev) => ({
        ...prev,
        [editingFile.lessonId]: (prev[editingFile.lessonId] ?? []).map(
          (file) => (file.id === updatedFile.id ? updatedFile : file),
        ),
      }));

      setEditingFile(null);
      showSuccess("Lesson media updated successfully.");
    } catch (updateError) {
      showError(getErrorMessage(updateError, "Failed to update lesson media."));
    } finally {
      setSavingFileEdit(false);
    }
  }

  async function confirmDeleteFileMedia() {
    if (!fileToDelete || !accessToken) return;
    if (!ensureCourseEditable()) return;

    try {
      setDeletingFile(true);
      setError("");
      setSuccessMessage("");

      await deleteInstructorLessonFile(
        courseId,
        fileToDelete.sectionId,
        fileToDelete.lessonId,
        fileToDelete.file.id,
        accessToken,
      );

      setUploadedFiles((prev) => ({
        ...prev,
        [fileToDelete.lessonId]: (prev[fileToDelete.lessonId] ?? []).filter(
          (file) => file.id !== fileToDelete.file.id,
        ),
      }));

      setFileToDelete(null);
      showSuccess("Lesson media deleted successfully.");
    } catch (deleteError) {
      showError(getErrorMessage(deleteError, "Failed to delete lesson media."));
    } finally {
      setDeletingFile(false);
    }
  }

  if (loading) {
    return (
      <p className="py-6 text-muted-foreground" role="status">
        Loading curriculum…
      </p>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="grid min-w-0 gap-4 sm:items-center">
          <div
            className={
              course
                ? "grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4"
                : "min-w-0"
            }
          >
            {course ? (
              <div className="overflow-hidden rounded-lg">
                <CourseImage
                  course={{
                    title: course.title,
                    shortDescription: course.shortDescription,
                    thumbnailUrl: course.thumbnailUrl,
                  }}
                  uploadedOnly
                />
              </div>
            ) : null}
            <h2 className="text-xl leading-tight font-semibold [overflow-wrap:anywhere] sm:text-2xl">
              {course?.title ?? "Course not available"}
            </h2>
          </div>
        </div>

        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-3 text-sm">
          <SummaryItem
            label="Sections"
            value={curriculumSummary.totalSections}
          />
          <SummaryItem
            label="Active sections"
            value={curriculumSummary.activeSections}
          />
          <SummaryItem
            label="Loaded lessons"
            value={curriculumSummary.totalLessons}
          />
          <SummaryItem
            label="Loaded media files"
            value={curriculumSummary.totalMedia}
          />
        </dl>

        {!canEditCourse ? (
          <p className="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm leading-6 text-amber-900">
            {lockedMessage}
          </p>
        ) : null}

        <Toast
          key={successMessage ?? error ?? ""}
          error={error}
          successMessage={successMessage}
        />
      </div>

      <h2 className="text-xl font-semibold tracking-tight">Sections</h2>
      <SectionList
        sections={sections}
        collapsedSections={collapsedSections}
        onToggleSection={toggleSectionCollapse}
        onEditSection={startEditSection}
        onDeleteSection={setSectionToDelete}
        onToggleSectionStatus={handleToggleSection}
        onAddLesson={openLessonForm}
        editingSectionId={editingSectionId}
        onSaveSection={handleUpdateSection}
        onCancelEditSection={() => setEditingSectionId(null)}
        editSectionTitle={editSectionTitle}
        onEditSectionTitleChange={setEditSectionTitle}
        editSectionDescription={editSectionDescription}
        onEditSectionDescriptionChange={setEditSectionDescription}
        canEditCourse={canEditCourse}
        lockedMessage={lockedMessage}
        sectionLessonsLoading={sectionLessonsLoading}
        sectionLessonsError={sectionLessonsError}
        onLoadSectionLessons={loadSectionLessons}
        onRetryLoadSectionLessons={(id) => loadSectionLessons(id, true)}
        // Lesson form props
        lessonFormSectionId={lessonFormSectionId}
        lessonDraftForm={lessonDraftForm}
        setLessonDraftForm={setLessonDraftForm}
        creatingLessonSectionId={creatingLessonSectionId}
        onCreateLesson={handleCreateLesson}
        onCloseLessonForm={closeLessonForm}
        onSelectNewLessonFile={handleSelectNewLessonFile}
        // Lesson management props
        uploadedFiles={uploadedFiles}
        editingLessonId={editingLessonId}
        setEditingLessonId={setEditingLessonId}
        editLessonTitle={editLessonTitle}
        setEditLessonTitle={setEditLessonTitle}
        editLessonDescription={editLessonDescription}
        setEditLessonDescription={setEditLessonDescription}
        onUpdateLesson={handleUpdateLesson}
        onToggleLesson={handleToggleLesson}
        onDeleteLesson={(lesson, sectionId) => {
          setLessonToDelete({ lesson, sectionId });
        }}
        onMoveLesson={moveLesson}
        onAssignSkill={(sectionId, lesson) => {
          setSkillDialogLesson({ ...lesson, sectionId });
        }}
        skillDialogLesson={skillDialogLesson}
        setSkillDialogLesson={setSkillDialogLesson}
        // Media management props
        mediaLinkForms={mediaLinkForms}
        setMediaLinkForms={setMediaLinkForms}
        savingMediaLinkLessonId={savingMediaLinkLessonId}
        onAttachLessonMediaUrl={handleAttachLessonMediaUrl}
        pendingUpload={pendingUpload}
        setPendingUpload={setPendingUpload}
        uploading={uploading}
        onSelectLessonFile={handleSelectLessonFile}
        cancelPendingUpload={cancelPendingUpload}
        onConfirmUploadLessonFile={handleConfirmUploadLessonFile}
        editingFile={editingFile}
        setEditingFile={setEditingFile}
        savingFileEdit={savingFileEdit}
        onUpdateFileMedia={handleUpdateFileMedia}
        fileToDelete={fileToDelete}
        setFileToDelete={setFileToDelete}
        deletingFile={deletingFile}
        onConfirmDeleteFileMedia={confirmDeleteFileMedia}
      />
      <div
        aria-label="Curriculum actions"
        className="sticky bottom-0 z-30 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-2 py-2 shadow-sm sm:px-3"
        role="group"
      >
        <button
          className="min-h-11 rounded-full px-3 text-sm font-semibold text-primary hover:bg-muted"
          disabled={!sections.length}
          onClick={() =>
            setCollapsedSections(
              Object.fromEntries(sections.map(({ id }) => [id, true])),
            )
          }
          type="button"
        >
          Collapse all
        </button>
        <button
          className="min-h-11 rounded-full px-3 text-sm font-semibold text-primary hover:bg-muted"
          disabled={!sections.length}
          onClick={() => setCollapsedSections({})}
          type="button"
        >
          Expand all
        </button>
        {canEditCourse && sections.length > 1 ? (
          <Link
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-primary hover:bg-muted"
            href={`/instructor/courses/${courseId}/curriculum/reorder`}
          >
            Reorder sections
          </Link>
        ) : null}
        <button
          className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-focus disabled:opacity-50"
          disabled={!canEditCourse}
          onClick={() => setSectionModalOpen(true)}
          type="button"
        >
          <Plus aria-hidden="true" size={16} /> Add section
        </button>
      </div>

      <InstructorModal
        onClose={() => setSectionModalOpen(false)}
        open={sectionModalOpen}
        title="Add section"
      >
        <form className="grid gap-3" onSubmit={handleCreateSection}>
          <label className="grid gap-1 font-medium">
            Section title
            <input
              className={fieldClasses}
              onChange={(event) => setSectionTitle(event.target.value)}
              required
              value={sectionTitle}
            />
          </label>
          <label className="grid gap-1 font-medium">
            Description (optional)
            <textarea
              className={fieldClasses}
              onChange={(event) => setSectionDescription(event.target.value)}
              rows={3}
              value={sectionDescription}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => setSectionModalOpen(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              disabled={creatingSection}
              type="submit"
            >
              {creatingSection ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </InstructorModal>

      <InstructorModal
        onClose={() => setSectionToDelete(null)}
        open={sectionToDelete !== null}
        title="Delete section"
      >
        <p>
          Delete section{" "}
          <span className="font-semibold text-foreground">
            {sectionToDelete?.title}
          </span>{" "}
          and all of its lessons? This action cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => setSectionToDelete(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger bg-danger px-5 text-sm font-semibold text-danger-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={confirmDeleteSection}
            type="button"
          >
            Delete
          </button>
        </div>
      </InstructorModal>

      <InstructorModal
        onClose={() => setLessonToDelete(null)}
        open={lessonToDelete !== null}
        title="Delete lesson"
      >
        <p>
          Delete lesson{" "}
          <span className="font-semibold text-foreground">
            {lessonToDelete?.lesson.title}
          </span>
          ? This action cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => setLessonToDelete(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger bg-danger px-5 text-sm font-semibold text-danger-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={confirmDeleteLesson}
            type="button"
          >
            Delete
          </button>
        </div>
      </InstructorModal>

      <InstructorModal
        onClose={cancelPendingUpload}
        open={pendingUpload !== null}
        title="Upload lesson file"
      >
        {pendingUpload ? (
          <div className="grid gap-3">
            <p>
              Upload{" "}
              <span className="font-semibold text-foreground">
                {pendingUpload.file.name}
              </span>{" "}
              ({mediaTypeLabels[pendingUpload.mediaType]}) to{" "}
              {pendingUpload.lesson.title}?
            </p>
            {pendingUpload.previewUrl ? (
              <LessonMediaPreview
                label={pendingUpload.file.name}
                type={pendingUpload.mediaType}
                url={pendingUpload.previewUrl}
              />
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                disabled={uploading !== null}
                onClick={cancelPendingUpload}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                disabled={uploading !== null}
                onClick={handleConfirmUploadLessonFile}
                type="button"
              >
                {uploading ? uploading.progressText : "Upload"}
              </button>
            </div>
          </div>
        ) : null}
      </InstructorModal>

      <InstructorModal
        onClose={() => setEditingFile(null)}
        open={editingFile !== null}
        title="Edit lesson media"
      >
        {editingFile ? (
          <div className="grid gap-3">
            <div>
              <label className="text-sm font-medium" htmlFor="file-url">
                URL
              </label>
              <input
                className={fieldClasses}
                id="file-url"
                onChange={(event) =>
                  updateEditingFileForm({ url: event.target.value })
                }
                value={editingFile.form.url}
              />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="file-filename">
                Filename
              </label>
              <input
                className={fieldClasses}
                id="file-filename"
                onChange={(event) =>
                  updateEditingFileForm({ filename: event.target.value })
                }
                value={editingFile.form.filename}
              />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="file-type">
                Media type
              </label>
              <select
                className={fieldClasses}
                id="file-type"
                onChange={(event) =>
                  updateEditingFileForm({
                    type: event.target.value as MediaType,
                  })
                }
                value={editingFile.form.type}
              >
                {(
                  [
                    "IMAGE",
                    "VIDEO",
                    "AUDIO",
                    "DOCUMENT",
                    "OTHER",
                  ] as MediaType[]
                ).map((type) => (
                  <option key={type} value={type}>
                    {mediaTypeLabels[type]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                disabled={savingFileEdit}
                onClick={() => setEditingFile(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                disabled={savingFileEdit}
                onClick={handleUpdateFileMedia}
                type="button"
              >
                {savingFileEdit ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        ) : null}
      </InstructorModal>

      <InstructorModal
        onClose={() => setFileToDelete(null)}
        open={fileToDelete !== null}
        title="Remove lesson media"
      >
        <p>
          Remove{" "}
          <span className="font-semibold text-foreground">
            {fileToDelete?.file.filename || "this file"}
          </span>{" "}
          from the lesson?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={deletingFile}
            onClick={() => setFileToDelete(null)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger bg-danger px-5 text-sm font-semibold text-danger-foreground disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={deletingFile}
            onClick={confirmDeleteFileMedia}
            type="button"
          >
            {deletingFile ? "Removing..." : "Remove"}
          </button>
        </div>
      </InstructorModal>

      {skillDialogLesson && (
        <AssignSkillToLessonDialog
          courseId={courseId}
          lessonTitle={skillDialogLesson.title}
          assignedSkills={skillDialogLesson.skills ?? []}
          onClose={() => setSkillDialogLesson(null)}
          onAssign={(skill) =>
            handleAssignSkillToLesson(
              skillDialogLesson.sectionId,
              skillDialogLesson,
              skill,
            )
          }
          onRemove={(skill) =>
            handleDetachSkillFromLesson(
              skillDialogLesson.sectionId,
              skillDialogLesson,
              skill,
            )
          }
          onCreate={(skill) =>
            setAllCourseSkills((current) =>
              current.some((existing) => existing.id === skill.id)
                ? current
                : [...current, skill],
            )
          }
          allCourseSkills={allCourseSkills}
        />
      )}
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold text-primary tabular-nums">{value}</dd>
    </div>
  );
}
