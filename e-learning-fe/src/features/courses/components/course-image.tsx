"use client";

import Image from "next/image";
import { useState } from "react";
import { BookOpen } from "lucide-react";

import type { PublicCourse } from "../types/course";
import { canUseNextImage, getCourseImageSource } from "../utils/course-data";

type CourseImageProps = {
  course: Pick<
    PublicCourse,
    "categories" | "shortDescription" | "thumbnailUrl" | "title"
  >;
  compact?: boolean;
  uploadedOnly?: boolean;
};

const bundledIllustrations = new Set([
  "ai.png",
  "auth-illustration.png",
  "home-learning-workspace.png",
  "nestjs.png",
  "nextjs.png",
]);

function getUploadedThumbnail(value?: string | null) {
  const source = value?.trim();
  if (!source) return null;

  try {
    const url = new URL(source, "https://local.invalid");
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const filename = decodeURIComponent(url.pathname)
      .split("/")
      .at(-1)
      ?.toLowerCase();
    if (filename && bundledIllustrations.has(filename)) return null;
    if (source.startsWith("/") && !source.startsWith("//")) {
      return url.pathname + url.search;
    }
    return url.origin === "https://local.invalid" ? null : url.href;
  } catch {
    return null;
  }
}

export function CourseImage({
  course,
  compact = false,
  uploadedOnly = false,
}: CourseImageProps) {
  const imageSource = uploadedOnly
    ? getUploadedThumbnail(course.thumbnailUrl)
    : compact
      ? course.thumbnailUrl?.trim() || null
      : getCourseImageSource(course);

  return (
    <CourseThumbnail
      compact={compact && !uploadedOnly}
      key={imageSource ?? "no-thumbnail"}
      source={imageSource}
      title={course.title}
      uploadedOnly={uploadedOnly}
    />
  );
}

function CourseThumbnail({
  compact,
  source,
  title,
  uploadedOnly,
}: {
  compact: boolean;
  source: string | null;
  title: string;
  uploadedOnly: boolean;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    "loading",
  );
  const optimized =
    source &&
    canUseNextImage(source) &&
    !(uploadedOnly && source.startsWith("/") && source.includes("?"));
  const showPlaceholder =
    !source || status === "failed" || (!uploadedOnly && status === "loading");
  const imageSizing = uploadedOnly
    ? { width: 800, height: 480 }
    : {
        fill: true,
        sizes: "(min-width: 1024px) 28vw, (min-width: 640px) 45vw, 100vw",
      };

  return (
    <div
      className={`course-card__cover relative w-full overflow-hidden bg-muted ${compact ? "h-28 sm:h-36" : "aspect-video"}`}
      data-cover-fallback={
        uploadedOnly && (!source || status === "failed") ? "" : undefined
      }
    >
      {showPlaceholder ? (
        <div
          aria-hidden="true"
          className="course-card__cover-fallback absolute inset-0 grid place-items-center text-muted-foreground"
        >
          <BookOpen size={32} strokeWidth={1.5} />
        </div>
      ) : null}
      {!source || status === "failed" ? null : optimized ? (
        <Image
          {...imageSizing}
          alt={title}
          className={
            uploadedOnly
              ? "absolute inset-0 h-full w-full object-cover"
              : "object-cover"
          }
          onError={() => setStatus("failed")}
          onLoad={() => setStatus("loaded")}
          src={source}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={title}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          onError={() => setStatus("failed")}
          onLoad={() => setStatus("loaded")}
          src={source}
          height={480}
          width={800}
        />
      )}
    </div>
  );
}
