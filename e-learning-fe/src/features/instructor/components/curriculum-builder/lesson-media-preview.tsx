"use client";

import { useEffect, useRef, useState } from "react";
import { getYoutubeEmbedUrl } from "@/features/learning/utils/media-url";
import { HlsQuality, isHlsSource } from "@/features/learning/components/learning-space/hls-quality";
import { useLessonStream } from "@/features/learning/components/learning-space/use-lesson-stream";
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
  url: original,
  type,
  label,
}: {
  url: string;
  type: MediaType;
  label: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const stream = useLessonStream(type === "VIDEO" ? original : "");
  const url = type === "VIDEO" ? stream.src : original;
  const previewVideo = useRef<HTMLVideoElement>(null);
  const [playingUrl, setPlayingUrl] = useState<string>();
  const validUrl = isValidUrl(url) || url.startsWith("blob:");
  if (!validUrl || stream.pending) return null;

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
    if (isHlsSource(url)) {
      return (
        <>
          <video
            aria-label={label}
            className="aspect-video w-full max-w-md rounded-md bg-black"
            controls
            onError={() => setFailedUrl(url)}
            playsInline
            preload="metadata"
            ref={previewVideo}
            poster={stream.poster}
            crossOrigin={stream.privateMedia ? "use-credentials" : undefined}
          />
          <HlsQuality key={url} src={url} videoRef={previewVideo} authenticated={stream.privateMedia} />
        </>
      );
    }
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
        crossOrigin={stream.privateMedia ? "use-credentials" : undefined}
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

function PdfPreview({
  url,
  label,
  authenticated,
}: {
  url: string;
  label: string;
  authenticated?: boolean;
}) {
  const [source, setSource] = useState<string>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    async function loadPdf() {
      try {
        const response = await fetch(url, {
          credentials: authenticated ? "include" : "omit",
          headers: authenticated
            ? { "ngrok-skip-browser-warning": "true" }
            : undefined,
          signal: controller.signal,
        });
        if (authenticated && [401, 403, 404].includes(response.status)) {
          if (!controller.signal.aborted) {
            setFailure(
              response.status === 401
                ? "Your session has expired. Sign in again."
                : response.status === 403
                  ? "You do not have permission to view this file."
                  : "This file is no longer available.",
            );
          }
          return;
        }
        if (!response.ok) throw new Error("PDF request failed.");
        const body = await response.blob();
        if (!(await body.slice(0, 5).text()).startsWith("%PDF-")) {
          throw new Error("The response is not a PDF.");
        }
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(
          new Blob([body], { type: "application/pdf" }),
        );
        setSource(objectUrl);
      } catch {
        if (!controller.signal.aborted)
          setFailure(
            "Could not display the PDF. Open the original file to view it.",
          );
      }
    }
    void loadPdf();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [authenticated, url]);

  if (failure) return <p role="alert">{failure}</p>;
  if (!source) return <p role="status">Loading PDF…</p>;
  return (
    <iframe
      className="h-[min(70vh,48rem)] w-full rounded-md border border-border"
      loading="lazy"
      src={source}
      title={label}
    />
  );
}

export function LessonMediaDisclosure(props: {
  url: string;
  type: MediaType;
  label: string;
  summaryLabel?: string;
  mimeType?: string | null;
  authenticated?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const pdf =
    props.type === "DOCUMENT" &&
    (props.mimeType === "application/pdf" ||
      /\.pdf$/i.test(props.label) ||
      /\.pdf(?:[?#]|$)/i.test(props.url));
  if (
    (!pdf && !["VIDEO", "IMAGE", "AUDIO"].includes(props.type)) ||
    !isValidUrl(props.url)
  )
    return null;
  return (
    <details
      className="mt-1"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary [overflow-wrap:anywhere]">
        {props.summaryLabel ?? (pdf ? "Preview PDF" : "Preview media")}
      </summary>
      {open &&
        (pdf ? (
          <PdfPreview key={props.url} {...props} />
        ) : (
          <LessonMediaPreview {...props} />
        ))}
    </details>
  );
}
