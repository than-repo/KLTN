import type { FormEventHandler } from "react";
import styles from "./course-certificate.module.css";

export function CourseCertificateFeedback({
  onSubmit,
  submitting,
  error,
}: {
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitting: boolean;
  error: string | null;
}) {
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
