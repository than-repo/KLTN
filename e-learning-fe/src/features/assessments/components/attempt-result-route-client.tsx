"use client";

import Link from "next/link";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { LearningWorkspace } from "@/features/learning/components/learning-space/learning-workspace";

import { AttemptResult, ResultSkeleton } from "./attempt-result";
import { CourseCertificatePanel } from "./course-certificate-panel";
import styles from "./learner-assessment-entry.module.css";

type AttemptResultRouteClientProps = {
  assessmentId: string;
  attemptId: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
};

export function AttemptResultRouteClient({
  assessmentId,
  attemptId,
  courseId,
  courseSlug,
  courseTitle,
}: AttemptResultRouteClientProps) {
  const { accessToken, status } = useAuth();

  return (
    <LearningWorkspace courseTitle={courseTitle} viewKey={attemptId}>
      {accessToken ? (
        <CourseCertificatePanel courseId={courseId} key={attemptId}>
          <AttemptResult
            accessToken={accessToken}
            assessmentId={assessmentId}
            attemptId={attemptId}
            courseId={courseId}
            courseSlug={courseSlug}
          />
        </CourseCertificatePanel>
      ) : status === "loading" ? (
        <ResultSkeleton />
      ) : (
        <section className={`${styles.panel} p-[var(--inset)]`}>
          <h2 className={styles.title}>Sign in to view your result</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className={styles.secondaryButton} href="/auth">
              Go to login
            </Link>
            <Link
              className={styles.textButton}
              href={`/courses/${encodeURIComponent(courseSlug)}/learn?assessment=${encodeURIComponent(assessmentId)}`}
            >
              Back to assessment
            </Link>
          </div>
        </section>
      )}
    </LearningWorkspace>
  );
}
