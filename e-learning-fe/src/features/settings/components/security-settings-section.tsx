"use client";

import { changePassword, forgotPassword } from "@/features/auth/api/auth-api";
import { useState, type FormEvent } from "react";

const sectionClasses = "rounded-xl border border-border bg-card p-4 sm:p-6";

const actionCardClasses =
  "flex flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between";

const actionButtonClasses =
  "inline-flex h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60";

const primaryButtonClasses =
  "inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

const inputClasses =
  "mt-2 min-h-11 w-full rounded-lg border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-ring";

const passwordPattern =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

type SecuritySettingsSectionProps = {
  accessToken: string;
  email?: string;
  onAccessTokenChanged?: (accessToken: string) => void;
};

function PasswordRecoveryCard({ email }: { email?: string }) {
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  async function handleSendResetLink() {
    if (!email || isSending) return;

    setIsSending(true);
    setFeedback(null);
    try {
      const result = await forgotPassword({ email });
      setFeedback({ message: result.message, isError: false });
    } catch {
      setFeedback({
        message: "Unable to request a reset link. Please try again.",
        isError: true,
      });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className={actionCardClasses}>
      <div>
        <h3 className="font-semibold text-foreground">Forgot password</h3>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          Request a password reset link for the email on your account.
        </p>
        {feedback && (
          <p
            className={`mt-2 text-sm ${feedback.isError ? "text-danger" : "text-success"}`}
            role={feedback.isError ? "alert" : "status"}
          >
            {feedback.message}
          </p>
        )}
      </div>
      <button
        className={actionButtonClasses}
        disabled={!email || isSending}
        onClick={handleSendResetLink}
        type="button"
      >
        {isSending ? "Sending..." : "Send reset link"}
      </button>
    </div>
  );
}

function validateChangePasswordForm(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
) {
  if (!currentPassword) {
    return "Current password is required.";
  }

  if (!newPassword) {
    return "New password is required.";
  }

  if (newPassword === currentPassword) {
    return "New password must be different from current password.";
  }

  if (!passwordPattern.test(newPassword)) {
    return "Password needs uppercase, lowercase, number, and special character.";
  }

  if (newPassword !== confirmPassword) {
    return "Passwords do not match.";
  }

  return null;
}

export function SecuritySettingsSection({
  accessToken,
  email,
  onAccessTokenChanged,
}: SecuritySettingsSectionProps) {
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);

  async function handleChangePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateChangePasswordForm(
      currentPassword,
      newPassword,
      confirmPassword,
    );

    if (validationError) {
      setFormError(validationError);
      setSuccessMessage(null);
      return;
    }

    setFormError(null);
    setSuccessMessage(null);
    setIsSubmittingPassword(true);

    try {
      const result = await changePassword(accessToken, {
        currentPassword,
        newPassword,
      });

      onAccessTokenChanged?.(result.accessToken);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setIsChangePasswordOpen(false);
      setSuccessMessage(result.message || "Password changed successfully.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to change password. Please try again.",
      );
    } finally {
      setIsSubmittingPassword(false);
    }
  }

  function handleToggleChangePassword() {
    setIsChangePasswordOpen((current) => !current);
    setFormError(null);
    setSuccessMessage(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <section className={sectionClasses}>
      <h2 className="text-xl font-semibold text-foreground">Security</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Manage your password, account recovery, and email verification settings.
      </p>

      <div className="mt-6 space-y-4">
        <div className={actionCardClasses}>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-foreground">Password</h3>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-primary">
                Account protection
              </span>
            </div>

            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Update your password regularly to help keep your account secure.
              You may need to confirm your current password before creating a
              new one.
            </p>
          </div>

          <button
            className={primaryButtonClasses}
            onClick={handleToggleChangePassword}
            type="button"
          >
            {isChangePasswordOpen ? "Cancel" : "Change password"}
          </button>
        </div>

        {isChangePasswordOpen ? (
          <form
            className="rounded-xl border border-border bg-background p-4 sm:p-5"
            onSubmit={handleChangePasswordSubmit}
          >
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label
                  className="text-sm font-semibold text-foreground"
                  htmlFor="currentPassword"
                >
                  Current password
                </label>
                <input
                  autoComplete="current-password"
                  className={inputClasses}
                  id="currentPassword"
                  name="currentPassword"
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  type="password"
                  value={currentPassword}
                />
              </div>

              <div>
                <label
                  className="text-sm font-semibold text-foreground"
                  htmlFor="newPassword"
                >
                  New password
                </label>
                <input
                  autoComplete="new-password"
                  className={inputClasses}
                  id="newPassword"
                  name="newPassword"
                  onChange={(event) => setNewPassword(event.target.value)}
                  type="password"
                  value={newPassword}
                />
              </div>

              <div>
                <label
                  className="text-sm font-semibold text-foreground"
                  htmlFor="confirmPassword"
                >
                  Confirm password
                </label>
                <input
                  autoComplete="new-password"
                  className={inputClasses}
                  id="confirmPassword"
                  name="confirmPassword"
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  type="password"
                  value={confirmPassword}
                />
              </div>
            </div>

            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Use at least 8 characters with uppercase, lowercase, number, and
              special character.
            </p>

            {formError ? (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {formError}
              </p>
            ) : null}

            <div className="mt-5 flex justify-end">
              <button
                className={primaryButtonClasses}
                disabled={isSubmittingPassword}
                type="submit"
              >
                {isSubmittingPassword ? "Saving..." : "Save new password"}
              </button>
            </div>
          </form>
        ) : null}

        {successMessage ? (
          <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {successMessage}
          </p>
        ) : null}

        <PasswordRecoveryCard key={email} email={email} />

        <div className={actionCardClasses}>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-foreground">
                Email verification
              </h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                Recommended
              </span>
            </div>

            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Verify your email address to protect your account, receive
              important security alerts, and recover access when needed.
            </p>
          </div>

          <button className={actionButtonClasses} type="button">
            Verify email
          </button>
        </div>
      </div>
    </section>
  );
}
