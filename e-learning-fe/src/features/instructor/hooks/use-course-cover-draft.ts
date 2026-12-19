"use client";

import { useEffect, useRef, useState } from "react";
import { uploadCourseCover } from "../api/course-cover-api";

export function useCourseCoverDraft() {
  const [cover, setCover] = useState<{ file: File; previewUrl: string } | null>(
    null,
  );
  const uploaded = useRef<{ courseId: string; file: File; url: string } | null>(
    null,
  );

  useEffect(() => {
    if (!cover) return;
    return () => URL.revokeObjectURL(cover.previewUrl);
  }, [cover]);

  function selectCover(file: File) {
    setCover({ file, previewUrl: URL.createObjectURL(file) });
  }

  function clearCover() {
    setCover(null);
    uploaded.current = null;
  }

  async function resolveCoverUrl(courseId: string, token: string) {
    if (!cover) return undefined;
    const cached = uploaded.current;
    if (cached?.file === cover.file && cached.courseId === courseId) {
      return cached.url;
    }

    const url = await uploadCourseCover(courseId, cover.file, token);
    uploaded.current = { courseId, file: cover.file, url };
    return url;
  }

  return { cover, selectCover, clearCover, resolveCoverUrl };
}
