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
};

export function CourseImage({ course, compact = false }: CourseImageProps) {
  const imageSource = compact
    ? course.thumbnailUrl?.trim() || null
    : getCourseImageSource(course);

  return (
    <CourseThumbnail
      compact={compact}
      key={imageSource ?? "no-thumbnail"}
      source={imageSource}
      title={course.title}
    />
  );
}

function CourseThumbnail({
  compact,
  source,
  title,
}: {
  compact: boolean;
  source: string | null;
  title: string;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    "loading",
  );

  return (
    <div
      className={`relative w-full overflow-hidden bg-muted ${compact ? "h-28 sm:h-36" : "aspect-video"}`}
    >
      {!source || status !== "loaded" ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center text-muted-foreground"
        >
          <BookOpen size={32} strokeWidth={1.5} />
        </div>
      ) : null}
      {!source || status === "failed" ? null : canUseNextImage(source) ? (
        <Image
          alt={title}
          className="object-cover"
          fill
          sizes="(min-width: 1024px) 28vw, (min-width: 640px) 45vw, 100vw"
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
        />
      )}
    </div>
  );
}
