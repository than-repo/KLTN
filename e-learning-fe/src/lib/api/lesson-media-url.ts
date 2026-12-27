import { getApiBaseUrl } from "@/lib/config/env";

const localLessonMediaPath =
  /^\/lesson-media\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/(?:content|preview)$/i;

export function isLocalLessonMediaUrl(url: string) {
  return localLessonMediaPath.test(url);
}

export function resolveLessonMediaUrl(url: string) {
  return isLocalLessonMediaUrl(url) ? getApiBaseUrl() + url : url;
}
