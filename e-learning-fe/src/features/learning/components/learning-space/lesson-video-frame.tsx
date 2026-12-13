import { ExternalLink } from "lucide-react";

import styles from "./lesson-video.module.css";

export function LessonVideoHeader({
  originalUrl,
  overlay = false,
  resolution,
  title,
}: {
  originalUrl: string;
  overlay?: boolean;
  resolution?: number;
  title: string;
}) {
  return (
    <div className={`${styles.header} ${overlay ? styles.headerOverlay : ""}`}>
      <div className={styles.videoIdentity}>
        {Boolean(resolution) && (
          <span className={styles.resolution}>{resolution}p</span>
        )}
        <span className={styles.videoTitle} title={title}>
          {title}
        </span>
      </div>
      <a
        aria-label="Open original video in a new tab"
        className={styles.control}
        href={originalUrl}
        rel="noreferrer"
        target="_blank"
        title="Open original video"
      >
        <ExternalLink aria-hidden="true" size={16} />
      </a>
    </div>
  );
}

export function EmbeddedLessonVideo({
  embedUrl,
  originalUrl,
  title,
}: {
  embedUrl: string;
  originalUrl: string;
  title: string;
}) {
  return (
    <section aria-label="Lesson video" className={styles.frame}>
      <LessonVideoHeader originalUrl={originalUrl} title={title} />
      <div className={styles.viewport}>
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className={styles.media}
          referrerPolicy="strict-origin-when-cross-origin"
          src={embedUrl}
          title={title}
        />
      </div>
    </section>
  );
}
