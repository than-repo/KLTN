"use client";

import { useEffect, useRef, useState } from "react";
import { getYoutubeEmbedUrl } from "@/features/learning/utils/media-url";
import { isValidUrl } from "../../utils/lesson-media";
import type { MediaType } from "../../types/instructor-course";

export function LessonUploadPreview({ file }: { file: File }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const url = URL.createObjectURL(file);
    video.src = url;
    return () => {
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return (
    <video
      aria-label={file.name}
      className="aspect-video w-full max-w-md rounded-md bg-black"
      controls
      playsInline
      preload="metadata"
      ref={videoRef}
    />
  );
}

export function LessonMediaPreview({
  url,
  type,
  label,
}: {
  url: string;
  type: MediaType;
  label: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const [playingUrl, setPlayingUrl] = useState<string>();
  const validUrl = isValidUrl(url) || url.startsWith("blob:");
  if (!validUrl) return null;

  const embed = type === "VIDEO" ? getYoutubeEmbedUrl(url) : null;
  const failed = failedUrl === url;
  const thumbnail = embed
    ? `https://i.ytimg.com/vi/${new URL(embed).pathname.split("/").pop()}/hqdefault.jpg`
    : undefined;
  if (embed && playingUrl !== url) {
    return (
      <button
        aria-label={`Play ${label}`}
        className="relative grid aspect-video w-full max-w-md place-items-center overflow-hidden rounded-md bg-muted font-semibold"
        onClick={() => setPlayingUrl(url)}
        type="button"
      >
        {!failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className="absolute size-full object-cover"
            loading="lazy"
            onError={() => setFailedUrl(url)}
            src={thumbnail}
          />
        ) : null}
        <span className="relative rounded-full bg-primary px-4 py-2 text-primary-foreground">
          Play video
        </span>
      </button>
    );
  }
  if (embed) {
    return (
      <iframe
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full max-w-md rounded-md"
        src={embed}
        title={label}
      />
    );
  }
  if (failed)
    return (
      <p className="text-sm text-muted-foreground">
        Preview unavailable. Open the original file to try again.
      </p>
    );
  if (type === "VIDEO") {
    const cloudinaryPoster = url.match(
      /^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)([^?#]+)\.[a-z0-9]+/i,
    );
    const poster = cloudinaryPoster
      ? `${cloudinaryPoster[1]}so_0/${cloudinaryPoster[2]}.jpg`
      : undefined;
    return (
      <video
        aria-label={label}
        className="aspect-video w-full max-w-md rounded-md bg-black"
        controls
        onError={() => setFailedUrl(url)}
        playsInline
        poster={poster}
        preload="metadata"
        src={url}
      />
    );
  }
  if (type === "IMAGE") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt={label}
        className="max-h-64 max-w-full rounded-md object-contain"
        loading="lazy"
        onError={() => setFailedUrl(url)}
        src={url}
      />
    );
  }
  if (type === "AUDIO") {
    return (
      <audio
        aria-label={label}
        className="w-full max-w-md"
        controls
        onError={() => setFailedUrl(url)}
        preload="metadata"
        src={url}
      />
    );
  }
  return null;
}

export function LessonMediaDisclosure(props: {
  url: string;
  type: MediaType;
  label: string;
  summaryLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  if (
    !["VIDEO", "IMAGE", "AUDIO"].includes(props.type) ||
    !isValidUrl(props.url)
  )
    return null;
  return (
    <details
      className="mt-1"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary [overflow-wrap:anywhere]">
        {props.summaryLabel ?? "Preview media"}
      </summary>
      {open ? <LessonMediaPreview {...props} /> : null}
    </details>
  );
}
