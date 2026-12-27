import { useEffect, useState } from "react";
import { apiBaseUrl } from "@/lib/config/env";
import { isLocalLessonMediaUrl } from "@/lib/api/lesson-media-url";

// Decide once per open. Never replace an MP4 while the learner is watching it.
export function useLessonStream(url: string) {
  const path = apiBaseUrl && url.startsWith(apiBaseUrl)
    ? url.slice(apiBaseUrl.length)
    : url;
  const local = Boolean(apiBaseUrl && isLocalLessonMediaUrl(path));
  const original = local ? apiBaseUrl + path : url;
  const privateMedia = local && path.endsWith("/content");
  const [checked, setChecked] = useState<{ url: string; ready: boolean }>();
  const master = original + "/hls/master.m3u8";

  useEffect(() => {
    if (!local) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    let active = true;
    void fetch(master, {
      method: "HEAD",
      credentials: privateMedia ? "include" : "omit",
      signal: controller.signal,
    })
      .then((response) => response.ok && !!response.headers.get("content-type")?.includes("mpegurl"))
      .catch(() => false)
      .then((ready) => {
        clearTimeout(timer);
        if (active) setChecked({ url: original, ready });
      });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [local, master, original, privateMedia]);

  const pending = local && checked?.url !== original;
  const ready = local && !pending && checked?.ready;
  return {
    src: ready ? master : original,
    pending,
    privateMedia,
    poster: ready ? original + "/hls/thumbnail.jpg" : undefined,
  };
}
