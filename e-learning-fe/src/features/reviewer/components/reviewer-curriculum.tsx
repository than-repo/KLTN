import { Badge } from "@/components/ui/badge";
import { LessonMediaDisclosure } from "@/features/instructor/components/curriculum-builder/lesson-media-preview";
import {
  inferMediaTypeFromUrl,
  isValidUrl,
} from "@/features/instructor/utils/lesson-media";

import type { ReviewerFileMedia } from "../types/reviewer";

type CurriculumSection = {
  id: string;
  title: string;
  description?: string | null;
  isActive?: boolean;
  lessons: {
    id: string;
    title: string;
    description?: string | null;
    lessonIndex?: number;
    files?: readonly ReviewerFileMedia[];
  }[];
};

export function ReviewerCurriculum({
  sections,
}: {
  sections: CurriculumSection[];
}) {
  return (
    <section className="grid min-w-0 gap-3" aria-label="Course curriculum">
      <h3 className="font-semibold">Curriculum ({sections.length})</h3>
      {sections.length ? (
        <ol className="grid gap-2">
          {sections.map((section) => (
            <li
              key={section.id}
              className="min-w-0 rounded-lg border border-border"
            >
              <details open>
                <summary className="min-h-11 cursor-pointer rounded-lg bg-muted px-3 py-3 text-sm font-semibold [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-ring">
                  {section.title}
                  {section.isActive === false ? (
                    <Badge className="ml-2">Inactive</Badge>
                  ) : null}
                </summary>
                <div className="px-3 py-2 sm:pl-6">
                  {section.description ? (
                    <p className="py-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {section.description}
                    </p>
                  ) : null}
                  <ol className="divide-y divide-border pl-3">
                    {(section.lessons ?? []).map((lesson, index) => (
                      <li className="py-2" key={lesson.id}>
                        <p className="text-sm font-medium [overflow-wrap:anywhere]">
                          {(lesson.lessonIndex ?? index) + 1}. {lesson.title}
                        </p>
                        {lesson.description ? (
                          <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                            {lesson.description}
                          </p>
                        ) : null}
                        {lesson.files ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {lesson.files.length}{" "}
                            {lesson.files.length === 1 ? "file" : "files"}
                          </p>
                        ) : null}
                        {lesson.files?.map((file) => {
                          if (
                            typeof file.url !== "string" ||
                            !isValidUrl(file.url) ||
                            (file.type?.toUpperCase() !== "VIDEO" &&
                              !file.mimeType
                                ?.toLowerCase()
                                .startsWith("video/") &&
                              inferMediaTypeFromUrl(file.url) !== "VIDEO")
                          ) {
                            return null;
                          }

                          const label = file.filename || lesson.title;
                          return (
                            <div
                              className="mt-2 rounded-md border border-border bg-card px-3 pb-2"
                              key={file.id}
                            >
                              <LessonMediaDisclosure
                                label={label}
                                summaryLabel={`Watch ${label}`}
                                type="VIDEO"
                                url={file.url}
                              />
                              <a
                                className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                                href={file.url}
                                rel="noopener noreferrer"
                                target="_blank"
                              >
                                Open original video
                              </a>
                            </div>
                          );
                        })}
                      </li>
                    ))}
                  </ol>
                </div>
              </details>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">
          No sections in this course.
        </p>
      )}
    </section>
  );
}
