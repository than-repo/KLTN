import { BookOpen, X } from "lucide-react";
import { useId, useLayoutEffect, useRef } from "react";

import { LessonContentViewer } from "@/features/learning/components/lesson-content-viewer";
import { LessonTabs } from "@/features/learning/components/lesson-tabs";
import type { LearningLessonDetail } from "@/features/learning/types/learning-course";
import { pickPrimaryFile } from "@/features/learning/utils/learning-course";
import { isLocalLessonMediaUrl } from "@/lib/api/lesson-media-url";
import styles from "./lesson-preview-dialog.module.css";

type LessonPreviewDialogProps = {
  courseSlug: string;
  lesson: LearningLessonDetail;
  onClose: () => void;
};

export default function LessonPreviewDialog({
  courseSlug,
  lesson,
  onClose,
}: LessonPreviewDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const files = lesson.files.filter(({ url }) =>
    isLocalLessonMediaUrl(url)
      ? url.endsWith("/preview")
      : /^https?:\/\//i.test(url),
  );
  const primary = pickPrimaryFile(files);

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    panel.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      panel.close();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      aria-labelledby={titleId}
      className={styles.dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      ref={dialog}
    >
      <header className={styles.header}>
        <div>
          <p className={styles.label}>
            <BookOpen aria-hidden="true" size={16} /> Free lesson preview
          </p>
          <h4 id={titleId}>{lesson.title}</h4>
        </div>
        <button
          aria-label="Close preview"
          className={styles.close}
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" size={20} />
        </button>
      </header>
      <div className={styles.content}>
        {primary && (
          <LessonContentViewer file={primary} lesson={lesson} preview />
        )}
        <LessonTabs courseSlug={courseSlug} lesson={{ ...lesson, files }} />
      </div>
    </dialog>
  );
}
