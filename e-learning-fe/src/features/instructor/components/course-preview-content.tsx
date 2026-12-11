"use client";

import Link from "next/link";
import { LessonMediaDisclosure } from "./curriculum-builder/lesson-media-preview";
import { useEffect, useState } from "react";

import { CourseImage } from "@/features/courses/components/course-image";
import { formatCourseLanguage } from "@/features/courses/utils/course-data";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";

import {
  getInstructorCourseSections,
  getInstructorCourse,
  submitInstructorCourseForReview,
} from "../api/instructor-course-api";
import { getInstructorCourseLessons } from "../api/instructor-lesson-api";
import { getInstructorLessonFiles } from "../api/instructor-lesson-file-api";
import type {
  InstructorCourse,
  LessonFileMedia,
  Section,
} from "../types/instructor-course";
import {
  canSubmitCourse,
  formatCourseStatusLabel,
  formatLevelLabel,
  getCourseStatusBadgeVariant,
  getSubmitLockedMessage,
} from "../utils/course-status";
import { formatCurrency, getErrorMessage } from "../utils/instructor-format";
import { mediaTypeLabels } from "../utils/lesson-media";
import { InstructorModal } from "./instructor-modal";

type CoursePreviewContentProps = {
  courseId: string;
};

export function CoursePreviewContent({ courseId }: CoursePreviewContentProps) {
  const { accessToken, status } = useAuth();

  const [course, setCourse] = useState<InstructorCourse | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [filesByLesson, setFilesByLesson] = useState<
    Record<string, LessonFileMedia[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    variant: "error" | "success";
  } | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    const token = accessToken;
    let isMounted = true;

    async function bootstrap() {
      try {
        const found = await getInstructorCourse(courseId, token);
        if (!isMounted) return;

        setCourse(found);

        const sectionList = await getInstructorCourseSections(
          courseId,
          { limit: 100 },
          token,
        );

        const nextFiles: Record<string, LessonFileMedia[]> = {};

        const sectionsWithLessons = await Promise.all(
          sectionList.map(async (section) => {
            try {
              const lessons = await getInstructorCourseLessons(
                courseId,
                section.id,
                { limit: 100, sortDirection: "asc", sortField: "lessonIndex" },
                token,
              );

              await Promise.all(
                lessons.map(async (lesson) => {
                  try {
                    nextFiles[lesson.id] = await getInstructorLessonFiles(
                      courseId,
                      section.id,
                      lesson.id,
                      { limit: 100, page: 1 },
                      token,
                    );
                  } catch {
                    nextFiles[lesson.id] = [];
                  }
                }),
              );

              return { ...section, lessons };
            } catch {
              return { ...section, lessons: section.lessons ?? [] };
            }
          }),
        );

        setSections(sectionsWithLessons);
        setFilesByLesson(nextFiles);
      } catch (loadError) {
        if (isMounted) {
          setError(getErrorMessage(loadError, "Unable to load the preview."));
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void bootstrap();

    return () => {
      isMounted = false;
    };
  }, [accessToken, courseId, status]);

  async function confirmSubmitForReview() {
    if (
      !course ||
      !accessToken ||
      !canSubmitCourse(course.status) ||
      submitting
    )
      return;

    try {
      setSubmitting(true);

      const submitted = await submitInstructorCourseForReview(
        course.id,
        accessToken,
      );
      setCourse({ ...course, ...submitted });
      setShowSubmitModal(false);
      setMessage({
        text: "Course submitted for review successfully.",
        variant: "success",
      });
    } catch (submitError) {
      setShowSubmitModal(false);
      setMessage({
        text: getErrorMessage(
          submitError,
          "Failed to submit the course for review.",
        ),
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }
  if (loading) {
    return (
      <p className="py-6 text-muted-foreground" role="status">
        Loading course preview…
      </p>
    );
  }

  if (error || !course) {
    return (
      <div
        className="rounded-xl border border-border bg-card px-5 py-8 text-center"
        role="alert"
      >
        <p className="text-lg font-semibold">Preview unavailable</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          {error ?? "Course not found or no longer available."}
        </p>
        <Link
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-6 text-base font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href="/instructor/courses"
        >
          Back to My Courses
        </Link>
      </div>
    );
  }

  const submitAllowed = canSubmitCourse(course.status);
  const submitLockedMessage = getSubmitLockedMessage(course.status);
  const lessonCount = sections.reduce(
    (sum, section) => sum + (section.lessons?.length ?? 0),
    0,
  );

  return (
    <div className="grid min-w-0 gap-5">
      <section
        aria-labelledby="preview-course-title"
        className="min-w-0 border-b border-border pb-5"
      >
        <div className="grid min-w-0 gap-4 sm:grid-cols-12 sm:grid-rows-[auto_1fr] sm:items-start sm:gap-x-6">
          <div className="min-w-0 [overflow-wrap:anywhere] sm:col-span-7">
            <h2
              className="text-2xl leading-tight font-semibold"
              id="preview-course-title"
            >
              {course.title}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant={getCourseStatusBadgeVariant(course.status)}>
                {formatCourseStatusLabel(course.status)}
              </Badge>
              <Badge>{formatLevelLabel(course.level)}</Badge>
              {course.language ? (
                <Badge>{formatCourseLanguage(course.language)}</Badge>
              ) : null}
              {course.categories?.map((category) => (
                <Badge key={category.id}>{category.name}</Badge>
              ))}
            </div>
            <p className="mt-3 text-lg font-semibold text-primary tabular-nums">
              {course.price !== undefined && course.price !== null
                ? formatCurrency(course.price)
                : "Free"}
            </p>
          </div>
          <div className="min-w-0 overflow-hidden rounded-lg sm:col-span-5 sm:row-span-2">
            <CourseImage
              course={{
                title: course.title,
                shortDescription: course.shortDescription,
                thumbnailUrl: course.thumbnailUrl,
              }}
              uploadedOnly
            />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-7">
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={`/instructor/courses/${course.id}/edit`}
            >
              Edit course
            </Link>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={`/instructor/courses/${course.id}/curriculum`}
            >
              Curriculum
            </Link>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              disabled={!submitAllowed || submitting}
              onClick={() => setShowSubmitModal(true)}
              type="button"
            >
              Submit for review
            </button>
          </div>
        </div>

        {course.shortDescription ? (
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">
            {course.shortDescription}
          </p>
        ) : null}

        {message ? (
          <p
            className={`mt-4 rounded-md px-4 py-3 text-sm leading-6 ${
              message.variant === "success"
                ? "border border-success/30 bg-success/10 text-success"
                : "border border-danger/30 bg-danger/10 text-danger"
            }`}
            role={message.variant === "success" ? "status" : "alert"}
          >
            {message.text}
          </p>
        ) : null}

        {!submitAllowed ? (
          <p className="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm leading-6 text-amber-900">
            {submitLockedMessage}
          </p>
        ) : null}
      </section>
      {course.description ||
      course.whatYouWillLearn?.length ||
      course.requirements?.length ? (
        <section
          aria-labelledby="preview-about-title"
          className="min-w-0 border-b border-border pb-5 [overflow-wrap:anywhere]"
        >
          <h2 className="text-xl font-semibold" id="preview-about-title">
            About this course
          </h2>

          {course.description ? (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {course.description}
            </p>
          ) : null}

          {course.whatYouWillLearn?.length || course.requirements?.length ? (
            <div className="mt-3 grid gap-4 md:grid-cols-12 md:gap-6">
              {course.whatYouWillLearn?.length ? (
                <div className="min-w-0 md:col-span-7">
                  <h3 className="text-sm font-semibold">
                    What you&apos;ll learn
                  </h3>
                  <ul
                    className="mt-2 divide-y divide-border text-sm text-muted-foreground"
                    role="list"
                  >
                    {course.whatYouWillLearn.map((item) => (
                      <li className="py-1.5 first:pt-0 last:pb-0" key={item}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {course.requirements?.length ? (
                <div className="min-w-0 md:col-span-5">
                  <h3 className="text-sm font-semibold">Requirements</h3>
                  <ul
                    className="mt-2 divide-y divide-border text-sm text-muted-foreground"
                    role="list"
                  >
                    {course.requirements.map((item) => (
                      <li className="py-1.5 first:pt-0 last:pb-0" key={item}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      <section aria-labelledby="preview-curriculum-title" className="min-w-0">
        <h2 className="text-xl font-semibold" id="preview-curriculum-title">
          Curriculum preview
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {sections.length} section{sections.length === 1 ? "" : "s"} ·{" "}
          {lessonCount} lesson{lessonCount === 1 ? "" : "s"}
        </p>

        {sections.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No sections have been added yet.
          </p>
        ) : (
          <ol className="mt-3 divide-y divide-border border-y border-border">
            {sections.map((section, sectionIndex) => (
              <li
                className="min-w-0 py-4 [overflow-wrap:anywhere]"
                key={section.id}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">
                    Section {sectionIndex + 1}: {section.title}
                  </h3>
                  <Badge variant={section.isActive ? "action" : "neutral"}>
                    {section.isActive ? "Active" : "Disabled"}
                  </Badge>
                </div>

                {(section.lessons ?? []).length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No lessons yet.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-border border-t border-border">
                    {(section.lessons ?? []).map((lesson, lessonIndex) => {
                      const lessonFiles = filesByLesson[lesson.id] ?? [];

                      return (
                        <li
                          className="min-w-0 py-3 text-sm last:pb-0"
                          key={lesson.id}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-medium">
                              {sectionIndex + 1}.{lessonIndex + 1}{" "}
                              {lesson.title}
                            </h4>
                            <Badge
                              variant={lesson.isActive ? "action" : "neutral"}
                            >
                              {lesson.isActive ? "Active" : "Disabled"}
                            </Badge>
                          </div>

                          {lessonFiles.length > 0 ? (
                            <ul className="mt-2 grid gap-1 text-xs text-muted-foreground">
                              {lessonFiles.map((file) => (
                                <li key={file.id}>
                                  {mediaTypeLabels[file.type] ?? "File"}:{" "}
                                  <a
                                    className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                                    href={file.url}
                                    rel="noreferrer"
                                    target="_blank"
                                  >
                                    {file.filename || "Open resource"}
                                  </a>
                                  <LessonMediaDisclosure
                                    label={file.filename || "Lesson media"}
                                    type={file.type}
                                    url={file.url}
                                  />
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-xs text-muted-foreground">
                              No media attached.
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
      <InstructorModal
        onClose={() => setShowSubmitModal(false)}
        open={showSubmitModal}
        title="Submit for review"
      >
        <p>
          Submit{" "}
          <span className="font-semibold text-foreground">{course.title}</span>{" "}
          to the reviewer? Course information will be locked while the review is
          in progress.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => setShowSubmitModal(false)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={!submitAllowed || submitting}
            onClick={confirmSubmitForReview}
            type="button"
          >
            {submitting ? "Submitting..." : "Submit"}
          </button>
        </div>
      </InstructorModal>
    </div>
  );
}
