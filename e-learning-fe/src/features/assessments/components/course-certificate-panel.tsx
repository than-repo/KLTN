"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import {
  type Certification,
  getCertification,
  submitCertificateFeedback,
} from "../api/certification-api";

const label = { PASS: "Pass", GOOD: "Good", EXCELLENT: "Excellent" };
const control =
  "mt-1 w-full rounded-md border border-border bg-background p-2.5";
const action =
  "min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-70";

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
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await submitCertificateFeedback(accessToken, courseId, {
        rating: Number(form.get("rating")),
        comment: String(form.get("comment") ?? "").trim() || undefined,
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

  return (
    <section className="mx-auto grid w-full max-w-2xl gap-5 rounded-xl border border-border bg-card p-6 sm:p-8">
      {certification?.status === "ISSUED" ? (
        <>
          <div className="grid gap-3 text-center">
            <h1 className="text-2xl font-semibold">Course certificate</h1>
            <p className="text-3xl font-semibold">
              {certification.certificate.learnerName}
            </p>
            <p className="text-lg">{certification.certificate.courseTitle}</p>
            <p className="font-medium">
              {label[certification.certificate.level]} ·{" "}
              {certification.certificate.averageScore.toLocaleString(
                undefined,
                {
                  maximumFractionDigits: 2,
                },
              )}
              /10
            </p>
            <p className="text-sm text-muted-foreground">
              Issued{" "}
              {new Date(
                certification.certificate.issuedAt,
              ).toLocaleDateString()}
            </p>
            <p className="break-all text-sm text-muted-foreground">
              Certificate ID {certification.certificate.id}
            </p>
          </div>
          <button
            className={`${action} justify-self-start print:hidden`}
            onClick={() => window.print()}
            type="button"
          >
            Print certificate
          </button>
        </>
      ) : certification?.status === "FEEDBACK_REQUIRED" ? (
        <>
          <div className="grid gap-2">
            <h1 className="text-2xl font-semibold">You earned a certificate</h1>
            <p className="text-muted-foreground">
              Rate the course to unlock your certificate.
            </p>
          </div>
          <form className="grid gap-4" onSubmit={submit}>
            <label className="text-sm font-medium">
              Course rating
              <select
                className={control}
                defaultValue=""
                name="rating"
                required
              >
                <option value="" disabled>
                  Choose a rating
                </option>
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} out of 5
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Course feedback (optional)
              <textarea
                className={control}
                maxLength={2000}
                name="comment"
                rows={4}
              />
            </label>
            {submitError && (
              <p className="text-sm text-danger" role="alert">
                {submitError}
              </p>
            )}
            <button
              className={`${action} justify-self-start`}
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Saving feedback…" : "Submit and view certificate"}
            </button>
          </form>
        </>
      ) : loadError ? (
        <div className="grid justify-items-start gap-3">
          <p role="alert">Unable to load your certificate.</p>
          <button
            className={action}
            onClick={() => setReload((value) => value + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : certification ? (
        <p>Your certificate is not available yet.</p>
      ) : (
        <p role="status">Checking your certificate…</p>
      )}
      <Link
        className="justify-self-start text-sm font-semibold text-primary print:hidden"
        href="/my-courses"
      >
        Back to My Courses
      </Link>
    </section>
  );
}
