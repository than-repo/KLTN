import { type FormEventHandler, useId } from "react";
import styles from "./course-certificate.module.css";

const publicationOptions = [
  { value: "PRIVATE", label: "Keep my comment private" },
  { value: "ANONYMOUS", label: "Publish anonymously" },
  { value: "IDENTIFIED", label: "Publish with my display name" },
] as const;

export function CourseCertificateFeedback({
  onSubmit,
  submitting,
  error,
}: {
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitting: boolean;
  error: string | null;
}) {
  const publicationHelpId = useId();

  return (
    <section className={styles.stateCard}>
      <header>
        <h1>Unlock your certificate</h1>
        <p>Rate the course to view your certificate of completion.</p>
      </header>
      <form className={styles.feedbackForm} onSubmit={onSubmit}>
        <fieldset>
          <legend>Course rating</legend>
          <div className={styles.rating}>
            {[1, 2, 3, 4, 5].map((rating) => (
              <label key={rating}>
                <input
                  aria-label={`${rating} out of 5`}
                  className="sr-only"
                  name="rating"
                  required
                  type="radio"
                  value={rating}
                />
                <span aria-hidden="true">★</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className={styles.comment}>
          <span>
            Course feedback <small>(optional)</small>
          </span>
          <textarea maxLength={2000} name="comment" rows={4} />
        </label>
        <fieldset aria-describedby={publicationHelpId} disabled={submitting}>
          <legend>Review visibility</legend>
          <p
            className="mt-2 text-sm text-muted-foreground"
            id={publicationHelpId}
          >
            Your rating counts toward the course average. Choose how your review
            is shared.
          </p>
          <div className="mt-2 grid gap-1">
            {publicationOptions.map(({ value, label }) => (
              <label
                className="flex min-h-11 items-center gap-2 text-sm"
                key={value}
              >
                <input
                  className="size-4 accent-primary"
                  defaultChecked={value === "PRIVATE"}
                  name="publication"
                  type="radio"
                  value={value}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <button className={styles.action} disabled={submitting} type="submit">
          {submitting ? "Saving feedback…" : "Submit and view certificate"}
        </button>
      </form>
    </section>
  );
}
