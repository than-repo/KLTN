"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import {
  type Certification,
  getCertification,
  submitCertificateFeedback,
} from "../api/certification-api";
import { CourseCertificateFeedback } from "./course-certificate-feedback";
import { CourseDiploma } from "./course-diploma";
import styles from "./course-certificate.module.css";

type CourseCertificatePanelProps = {
  courseId: string;
  children?: ReactNode;
};

export function CourseCertificatePanel(props: CourseCertificatePanelProps) {
  const { accessToken, user } = useAuth();
  if (!accessToken || !user) {
    return <p role="status">Checking your certificate…</p>;
  }
  return (
    <LearnerCertificatePanel
      key={`${user.id}:${props.courseId}`}
      accessToken={accessToken}
      {...props}
    />
  );
}

function LearnerCertificatePanel({
  accessToken,
  courseId,
  children,
}: CourseCertificatePanelProps & { accessToken: string }) {
  const [certification, setCertification] = useState<Certification | null>(
    null,
  );
  const [loadError, setLoadError] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reload, setReload] = useState(0);
  const hasResultFallback = children !== undefined;

  useEffect(() => {
    const controller = new AbortController();
    void getCertification(accessToken, courseId, {
      recheck: !hasResultFallback,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setCertification(data);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [accessToken, courseId, hasResultFallback, reload]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const publication = form.get("publication");
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await submitCertificateFeedback(accessToken, courseId, {
        rating: Number(form.get("rating")),
        comment: String(form.get("comment") ?? "").trim() || undefined,
        publication:
          publication === "ANONYMOUS" || publication === "IDENTIFIED"
            ? publication
            : undefined,
      });
      setCertification(updated);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Unable to save feedback.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (
    hasResultFallback &&
    (loadError || certification?.status === "IN_PROGRESS")
  ) {
    return children;
  }

  const certificate = certification?.certificate;

  return (
    <div className={certificate ? styles.view : styles.compactView}>
      <nav aria-label="Certificate actions" className={styles.toolbar}>
        <Link className={styles.backLink} href="/my-courses">
          <span aria-hidden="true">←</span> My Courses
        </Link>
        {certificate && (
          <button
            className={styles.action}
            onClick={() => window.print()}
            type="button"
          >
            Print / Save as PDF
          </button>
        )}
      </nav>
      {certificate ? (
        <CourseDiploma certificate={certificate} />
      ) : certification?.status === "FEEDBACK_REQUIRED" ? (
        <CourseCertificateFeedback
          onSubmit={submit}
          submitting={submitting}
          error={submitError}
        />
      ) : (
        <section className={styles.stateCard}>
          <h1>Course certificate</h1>
          {loadError ? (
            <>
              <p role="alert">Unable to load your certificate.</p>
              <button
                className={styles.action}
                onClick={() => setReload((value) => value + 1)}
                type="button"
              >
                Try again
              </button>
            </>
          ) : certification ? (
            <p>Your certificate is not available yet.</p>
          ) : (
            <p role="status">Checking your certificate…</p>
          )}
        </section>
      )}
    </div>
  );
}
