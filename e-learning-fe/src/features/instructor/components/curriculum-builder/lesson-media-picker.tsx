"use client";

import { Film, Upload } from "lucide-react";
import { useId, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { getLessonVideoLibrary } from "../../api/instructor-lesson-file-api";
import { getErrorMessage } from "../../utils/instructor-format";

export type LessonMediaSelection =
  | { source: "upload"; file: File; kind: "video" | "document" }
  | { source: "library"; filename: string };

type LessonMediaPickerProps = {
  disabled: boolean;
  onSelect: (selection: LessonMediaSelection) => void;
  selected?: LessonMediaSelection | null;
  onClear?: () => void;
};

const controlClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-surface-pearl px-3 text-sm font-medium hover:border-primary disabled:opacity-60";
const videoExtension = /\.(mp4|webm)$/i;
const documentExtension = /\.(pdf|docx|md)$/i;

export function LessonMediaPicker({
  disabled,
  onSelect,
  selected,
  onClear,
}: LessonMediaPickerProps) {
  const inputId = useId();
  const { accessToken } = useAuth();
  const [library, setLibrary] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function selectFile(file: File) {
    setError("");
    const isVideo = videoExtension.test(file.name);
    if (!isVideo && !documentExtension.test(file.name)) {
      setError("Choose an MP4, WebM, PDF, DOCX, or Markdown file.");
      return;
    }
    const maxSize = isVideo ? 1024 ** 3 : 25 * 1024 ** 2;
    if (file.size === 0 || file.size > maxSize) {
      setError(
        file.size === 0
          ? "Choose a file that is not empty."
          : isVideo
            ? "Choose a video no larger than 1 GiB."
            : "Choose a document no larger than 25 MiB.",
      );
      return;
    }
    onSelect({ source: "upload", file, kind: isVideo ? "video" : "document" });
  }

  async function loadLibrary() {
    if (!accessToken || loading) return;
    setError("");
    setLoading(true);
    try {
      setLibrary(await getLessonVideoLibrary(accessToken));
    } catch (error) {
      setError(getErrorMessage(error, "Could not load saved videos."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          accept=".mp4,.webm,.pdf,.docx,.md"
          className="peer sr-only"
          disabled={disabled}
          id={inputId}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) selectFile(file);
          }}
          type="file"
        />
        <label
          className={
            controlClass +
            " cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-disabled:cursor-default peer-disabled:opacity-60"
          }
          htmlFor={inputId}
        >
          <Upload className="size-4" aria-hidden="true" />
          Upload file
        </label>
        {library?.length ? (
          <select
            aria-label="Saved video filename"
            className={controlClass + " max-w-full"}
            disabled={disabled}
            value={selected?.source === "library" ? selected.filename : ""}
            onChange={(event) => {
              const filename = event.currentTarget.value;
              if (filename) {
                setError("");
                onSelect({ source: "library", filename });
              } else if (selected?.source === "library") {
                onClear?.();
              }
            }}
          >
            <option value="">Choose saved video</option>
            {library.map((filename) => (
              <option key={filename} value={filename}>
                {filename}
              </option>
            ))}
          </select>
        ) : (
          <button
            className={controlClass}
            disabled={disabled || loading || !accessToken}
            onClick={loadLibrary}
            type="button"
          >
            <Film className="size-4" aria-hidden="true" />
            {loading
              ? "Loading saved videos…"
              : library
                ? "Reload saved videos"
                : "Choose saved video"}
          </button>
        )}
      </div>
      {selected ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {selected.source === "upload" ? (
            <span className="break-all">{selected.file.name}</span>
          ) : null}
          {onClear ? (
            <button
              className="text-muted-foreground underline"
              disabled={disabled}
              onClick={onClear}
              type="button"
            >
              Clear selection
            </button>
          ) : null}
        </div>
      ) : null}
      {library?.length === 0 ? (
        <p role="status" className="text-sm text-muted-foreground">
          No saved videos are available.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
