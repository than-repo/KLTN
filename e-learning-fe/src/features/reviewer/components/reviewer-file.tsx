import { LessonMediaDisclosure } from "@/features/instructor/components/curriculum-builder/lesson-media-preview";
import {
  inferMediaTypeFromUrl,
  isValidUrl,
} from "@/features/instructor/utils/lesson-media";
import {
  isLocalLessonMediaUrl,
  resolveLessonMediaUrl,
} from "@/lib/api/lesson-media-url";
import type { ReviewerFileMedia } from "../types/reviewer";

export function ReviewerFile({
  file,
  label,
}: {
  file: ReviewerFileMedia;
  label: string;
}) {
  const local = isLocalLessonMediaUrl(file.url);
  const url = resolveLessonMediaUrl(file.url);
  if (!isValidUrl(url)) {
    return (
      <p className="py-2 text-sm text-muted-foreground">
        {label} — File unavailable
      </p>
    );
  }

  const type =
    file.type === "VIDEO" || file.mimeType?.startsWith("video/")
      ? "VIDEO"
      : file.mimeType === "application/pdf" || file.type === "DOCUMENT"
        ? "DOCUMENT"
        : inferMediaTypeFromUrl(url);

  return (
    <div className="mt-2 rounded-md border border-border bg-card px-3 pb-2 [overflow-wrap:anywhere]">
      <LessonMediaDisclosure
        authenticated={local}
        label={label}
        summaryLabel={`Preview ${label}`}
        type={type}
        url={url}
        mimeType={file.mimeType}
      />
      <a
        className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        href={url}
        rel="noopener noreferrer"
        target="_blank"
      >
        Open original · {label}
      </a>
    </div>
  );
}
