"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type Hls from "hls.js";

export function isHlsSource(src: string) {
  return /\.m3u8$/i.test(src.split(/[?#]/, 1)[0]);
}

// Only mount for HLS. Native video sources retain their own preload and seek behavior.
export function HlsQuality({
  src,
  videoRef,
  authenticated = false,
}: {
  src: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  authenticated?: boolean;
}) {
  const player = useRef<Hls | null>(null);
  const [levels, setLevels] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let nativePlayback = false;
    async function attach(element: HTMLVideoElement) {
      const { default: Hls } = await import("hls.js");
      if (disposed) return;
      if (!Hls.isSupported()) {
        if (element.canPlayType("application/vnd.apple.mpegurl")) {
          nativePlayback = true;
          element.src = src;
        } else {
          setFailed(true);
        }
        return;
      }
      const hls = new Hls({
        xhrSetup(xhr) {
          xhr.withCredentials = authenticated;
        },
      });
      player.current = hls;
      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        setLevels(
          data.levels.map((level) =>
            level.height
              ? `${level.height}p`
              : `${Math.round(level.bitrate / 1000)} kbps`,
          ),
        );
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal && !disposed) {
          setFailed(true);
          hls.destroy();
          player.current = null;
        }
      });
      hls.attachMedia(element);
      hls.loadSource(src);
    }
    void attach(video).catch(() => {
      if (!disposed) setFailed(true);
    });
    return () => {
      disposed = true;
      player.current?.destroy();
      player.current = null;
      if (nativePlayback) {
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [src, videoRef, authenticated]);

  if (failed)
    return (
      <p role="alert" className="py-2 text-sm text-muted-foreground">
        The video stream is unavailable. Try opening the original video.
      </p>
    );
  if (levels.length < 2) return null;
  return (
    <label className="mt-2 flex w-fit items-center gap-2 text-sm font-medium">
      Video quality
      <select
        className="min-h-10 rounded-md border border-border bg-card px-3 text-foreground"
        defaultValue="-1"
        onChange={(event) => {
          if (player.current)
            player.current.nextLevel = Number(event.currentTarget.value);
        }}
      >
        <option value="-1">Auto</option>
        {levels.map((label, index) => (
          <option value={index} key={index}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
