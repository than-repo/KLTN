"use client";

import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";

import {
  getMyProfile,
  updateMyProfile,
  uploadAvatar,
} from "../api/profile-api";
import type {
  ProfileGender,
  UpdateProfileInput,
  UserProfile,
} from "../types/profile";
import { ImageCropDialog } from "@/components/shared/image-crop-dialog";
import { ProfileAvatar } from "./profile-avatar";

const inputClasses =
  "block h-11 w-full min-w-0 max-w-full rounded-lg border border-input bg-card px-3 text-base font-normal text-foreground transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-danger motion-reduce:transition-none";

const labelClasses = "grid min-w-0 gap-2 text-sm font-medium text-foreground";

const primaryButtonClasses =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors enabled:hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-ink-muted motion-reduce:transition-none";

const secondaryButtonClasses =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none";

const genderOptions: Array<{ label: string; value: ProfileGender }> = [
  { label: "Male", value: "MALE" },
  { label: "Female", value: "FEMALE" },
  { label: "Other", value: "OTHER" },
  { label: "Prefer not to say", value: "PREFER_NOT_TO_SAY" },
];

type ProfileFormState = {
  avatarUrl: string;
  bio: string;
  dateOfBirth: string;
  fullName: string;
  gender: "" | ProfileGender;
  headline: string;
  phoneNumber: string;
};

type FieldErrors = Partial<
  Record<"avatarUrl" | "fullName" | "phoneNumber", string>
>;

const avatarTypes = ["image/jpeg", "image/png", "image/webp"];
const maxAvatarBytes = 5 * 1024 * 1024;

type PendingAvatar = {
  file: File;
  previewUrl: string;
};

const emptyFormState: ProfileFormState = {
  avatarUrl: "",
  bio: "",
  dateOfBirth: "",
  fullName: "",
  gender: "",
  headline: "",
  phoneNumber: "",
};

export function EditProfileForm() {
  const { accessToken, hasLoadedCurrentUser, status, updateUser, user } =
    useAuth();

  const [form, setForm] = useState<ProfileFormState>(emptyFormState);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingAvatar, setPendingAvatar] = useState<PendingAvatar | null>(
    null,
  );
  const [avatarToCrop, setAvatarToCrop] = useState<File | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    const profileAccessToken = accessToken;
    let isMounted = true;

    async function loadProfile() {
      setIsLoadingProfile(true);
      setLoadError(null);

      try {
        const sessionProfile = hasLoadedCurrentUser ? user : null;
        const nextProfile =
          sessionProfile ?? (await getMyProfile(profileAccessToken));

        if (!isMounted) {
          return;
        }

        setProfile(nextProfile);
        setForm(toFormState(nextProfile));
        if (!sessionProfile) updateUser(nextProfile, profileAccessToken);
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load your profile.",
        );
      } finally {
        if (isMounted) {
          setIsLoadingProfile(false);
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [accessToken, hasLoadedCurrentUser, retryCount, status, updateUser, user]);

  useEffect(() => {
    if (!pendingAvatar) {
      return;
    }

    return () => URL.revokeObjectURL(pendingAvatar.previewUrl);
  }, [pendingAvatar]);

  useEffect(() => {
    if (!isSaved) return;

    const timeout = window.setTimeout(() => setIsSaved(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [isSaved]);

  function updateField<Field extends keyof ProfileFormState>(
    field: Field,
    value: ProfileFormState[Field],
  ) {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));

    setFormError(null);
    setFieldErrors((errors) => ({ ...errors, [field]: undefined }));
    setIsSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;
    if (!accessToken || !profile) {
      setFormError("Your session is not ready. Please sign in again.");
      return;
    }

    const previous = toFormState(profile);
    const errors = validateForm(form, previous);

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setFormError(null);
    setIsSaved(false);
    setIsSubmitting(true);

    let nextForm = form;
    try {
      if (pendingAvatar) {
        setIsUploadingAvatar(true);
        const avatarUrl = await uploadAvatar(pendingAvatar.file, accessToken);
        nextForm = { ...form, avatarUrl };
        setForm(nextForm);
        setPendingAvatar(null);
        setIsUploadingAvatar(false);
      }

      const updatedProfile = await updateMyProfile(
        accessToken,
        getProfileChanges(nextForm, previous),
      );

      setProfile(updatedProfile);
      setForm(toFormState(updatedProfile));
      setPendingAvatar(null);
      updateUser(updatedProfile, accessToken);
      setIsSaved(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to update your profile.";
      if (pendingAvatar && nextForm === form) {
        setFieldErrors({ avatarUrl: message });
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
      setIsUploadingAvatar(false);
    }
  }

  function handleAvatarSelected(file: File | undefined) {
    if (avatarInputRef.current) {
      avatarInputRef.current.value = "";
    }

    if (!file) {
      return;
    }

    if (
      !avatarTypes.includes(file.type) ||
      file.size === 0 ||
      file.size > maxAvatarBytes
    ) {
      setFieldErrors((errors) => ({
        ...errors,
        avatarUrl: "Choose a JPEG, PNG, or WebP image up to 5 MB.",
      }));
      return;
    }

    setAvatarToCrop(file);
    setFieldErrors((errors) => ({ ...errors, avatarUrl: undefined }));
    setFormError(null);
    setIsSaved(false);
  }

  if (isLoadingProfile) {
    return (
      <p
        className="rounded-xl border border-border bg-card px-6 py-8 text-sm text-ink-muted"
        role="status"
      >
        Loading profile…
      </p>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="font-semibold">Could not load profile</p>
        <FieldError>{loadError}</FieldError>
        <button
          className={`mt-4 ${secondaryButtonClasses}`}
          onClick={() => setRetryCount((currentCount) => currentCount + 1)}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  }

  const displayProfile = profile ?? user;
  const displayName =
    form.fullName.trim() || displayProfile?.fullName || "User";
  const avatarSrc = pendingAvatar?.previewUrl ?? form.avatarUrl.trim();
  const hasChanges =
    profile !== null &&
    (pendingAvatar !== null ||
      Object.keys(getProfileChanges(form, toFormState(profile))).length > 0);
  const showFloatingSave = hasChanges || isSubmitting || isSaved;

  return (
    <form aria-busy={isSubmitting} onSubmit={handleSubmit}>
      <fieldset
        className="grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-6"
        disabled={isSubmitting}
      >
        <ProfileFormSection
          id="profile-public"
          title="Public information"
          description="Visible to anyone who visits your profile."
        >
          <div className="grid gap-4">
            <div className={labelClasses}>
              <label htmlFor="fullName">Full name</label>
              <input
                aria-describedby={
                  fieldErrors.fullName ? "fullName-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.fullName)}
                autoComplete="name"
                className={inputClasses}
                id="fullName"
                maxLength={100}
                minLength={2}
                name="fullName"
                onChange={(event) =>
                  updateField("fullName", event.target.value)
                }
                required
                type="text"
                value={form.fullName}
              />
              {fieldErrors.fullName && (
                <FieldError id="fullName-error">
                  {fieldErrors.fullName}
                </FieldError>
              )}
            </div>

            <label className={labelClasses}>
              <span>
                Headline{" "}
                <span className="font-normal text-ink-muted">(optional)</span>
              </span>
              <input
                className={inputClasses}
                maxLength={100}
                name="headline"
                onChange={(event) =>
                  updateField("headline", event.target.value)
                }
                type="text"
                value={form.headline}
              />
            </label>

            <label className={labelClasses}>
              <span>
                Bio{" "}
                <span className="font-normal text-ink-muted">(optional)</span>
              </span>
              <textarea
                className={`${inputClasses} h-auto min-h-24 resize-y py-2`}
                maxLength={1000}
                name="bio"
                onChange={(event) => updateField("bio", event.target.value)}
                rows={3}
                value={form.bio}
              />
            </label>

            {profile && (
              <Link
                className="inline-flex min-h-9 w-fit items-center gap-2 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                href={`/users/${encodeURIComponent(profile.id)}`}
                prefetch={false}
              >
                View public profile
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.5}
                />
              </Link>
            )}
          </div>
        </ProfileFormSection>

        <ProfileFormSection
          id="profile-personal"
          title="Personal information"
          description="These details are private."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={labelClasses}>
              <label htmlFor="phoneNumber">Phone number</label>
              <input
                aria-describedby={
                  fieldErrors.phoneNumber ? "phoneNumber-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.phoneNumber)}
                autoComplete="tel"
                className={inputClasses}
                id="phoneNumber"
                maxLength={20}
                name="phoneNumber"
                onChange={(event) =>
                  updateField("phoneNumber", event.target.value)
                }
                type="tel"
                value={form.phoneNumber}
              />
              {fieldErrors.phoneNumber && (
                <FieldError id="phoneNumber-error">
                  {fieldErrors.phoneNumber}
                </FieldError>
              )}
            </div>

            <label className={labelClasses}>
              Date of birth
              <input
                className={inputClasses}
                max={new Date().toISOString().slice(0, 10)}
                name="dateOfBirth"
                onChange={(event) =>
                  updateField("dateOfBirth", event.target.value)
                }
                type="date"
                value={form.dateOfBirth}
              />
            </label>

            <label className={labelClasses}>
              Gender
              <select
                className={inputClasses}
                name="gender"
                onChange={(event) =>
                  updateField(
                    "gender",
                    event.target.value as ProfileFormState["gender"],
                  )
                }
                value={form.gender}
              >
                <option value="">Not specified</option>
                {genderOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </ProfileFormSection>

        <ProfileFormSection id="profile-photo" title="Profile photo">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <ProfileAvatar name={displayName} src={avatarSrc} />
            <div className="min-w-0">
              <input
                accept={avatarTypes.join(",")}
                hidden
                onChange={(event) => {
                  handleAvatarSelected(event.currentTarget.files?.[0]);
                  event.currentTarget.value = "";
                }}
                ref={avatarInputRef}
                type="file"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  aria-describedby="profile-photo-guidance"
                  className={secondaryButtonClasses}
                  onClick={() => avatarInputRef.current?.click()}
                  type="button"
                >
                  {avatarSrc ? "Change photo" : "Choose photo"}
                </button>
                {avatarSrc && (
                  <button
                    className={secondaryButtonClasses}
                    onClick={() => {
                      setPendingAvatar(null);
                      updateField("avatarUrl", "");
                    }}
                    type="button"
                  >
                    Remove photo
                  </button>
                )}
              </div>
              <p
                className="mt-2 text-sm leading-5 text-ink-muted"
                id="profile-photo-guidance"
              >
                JPEG, PNG, or WebP up to 5 MB
              </p>
              {fieldErrors.avatarUrl && (
                <FieldError>{fieldErrors.avatarUrl}</FieldError>
              )}
            </div>
          </div>
        </ProfileFormSection>

        <ProfileFormSection id="profile-account" title="Account information">
          <dl className="divide-y divide-border">
            <InfoItem
              label="Email address"
              value={displayProfile?.email ?? "Not available"}
            />
            <InfoItem label="Role" value={formatRole(displayProfile?.role)} />
            <InfoItem
              label="Email verified"
              value={profile?.emailVerified ? "Yes" : "No"}
            />
            <InfoItem
              label="Last login"
              value={formatNullableDate(profile?.lastLoginAt)}
            />
          </dl>
        </ProfileFormSection>

        <div
          className={`lg:col-span-2 ${
            showFloatingSave
              ? "min-h-[calc(5rem+env(safe-area-inset-bottom))]"
              : ""
          }`}
        >
          <div
            className={
              showFloatingSave
                ? "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface-pearl pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/8%)]"
                : "rounded-xl border border-border bg-card"
            }
          >
            <div
              className={`flex items-center justify-between gap-3 py-3 ${
                showFloatingSave ? "learning-wrap" : "px-4 sm:px-6"
              }`}
            >
              <div className="min-w-0 text-sm text-ink-muted">
                {formError ? (
                  <FieldError>{formError}</FieldError>
                ) : (
                  <p className="flex items-center gap-2" role="status">
                    {isSaved ? (
                      <>
                        <Check
                          aria-hidden="true"
                          className="size-4 text-success"
                          strokeWidth={1.5}
                        />
                        Profile saved
                      </>
                    ) : hasChanges && !isSubmitting ? (
                      "Unsaved changes"
                    ) : null}
                  </p>
                )}
              </div>
              <button
                className={`${primaryButtonClasses} shrink-0`}
                disabled={!hasChanges}
                type="submit"
              >
                {isUploadingAvatar
                  ? "Uploading photo…"
                  : isSubmitting
                    ? "Saving…"
                    : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      </fieldset>
      {avatarToCrop && (
        <ImageCropDialog
          file={avatarToCrop}
          title="Crop profile photo"
          aspect={1}
          onCancel={() => setAvatarToCrop(null)}
          onCrop={(file) => {
            setPendingAvatar({ file, previewUrl: URL.createObjectURL(file) });
            setAvatarToCrop(null);
          }}
        />
      )}
    </form>
  );
}

function ProfileFormSection({
  children,
  description,
  id,
  title,
}: {
  children: ReactNode;
  description?: string;
  id: string;
  title: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid min-w-0 content-start gap-4 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold" id={id}>
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm leading-5 text-ink-muted">{description}</p>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
function FieldError({ children, id }: { children: string; id?: string }) {
  return (
    <p className="text-sm font-medium text-danger" id={id} role="alert">
      {children}
    </p>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 py-3 text-sm first:pt-0 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-medium tabular-nums [overflow-wrap:anywhere]">
        {value}
      </dd>
    </div>
  );
}
function toFormState(profile: UserProfile): ProfileFormState {
  return {
    avatarUrl: profile.avatarUrl ?? "",
    bio: profile.bio ?? "",
    dateOfBirth: toDateInputValue(profile.dateOfBirth),
    fullName: profile.fullName ?? "",
    gender: profile.gender ?? "",
    headline: profile.headline ?? "",
    phoneNumber: profile.phoneNumber ?? "",
  };
}

function normalizeForm(form: ProfileFormState): Required<UpdateProfileInput> {
  return {
    avatarUrl: form.avatarUrl.trim() || null,
    bio: form.bio.trim() || null,
    dateOfBirth: form.dateOfBirth || null,
    fullName: form.fullName.trim(),
    gender: form.gender || null,
    headline: form.headline.trim() || null,
    phoneNumber: form.phoneNumber.trim() || null,
  };
}

function getProfileChanges(
  form: ProfileFormState,
  previous: ProfileFormState,
): UpdateProfileInput {
  const saved = normalizeForm(previous);
  return Object.fromEntries(
    Object.entries(normalizeForm(form)).filter(
      ([field, value]) => value !== saved[field as keyof UpdateProfileInput],
    ),
  );
}

function validateForm(
  form: ProfileFormState,
  previous: ProfileFormState,
): FieldErrors {
  const { fullName, phoneNumber } = getProfileChanges(form, previous);
  const errors: FieldErrors = {};

  if (
    fullName !== undefined &&
    (fullName.length < 2 || fullName.length > 100)
  ) {
    errors.fullName = "Full name must be between 2 and 100 characters.";
  }
  if (phoneNumber && (phoneNumber.length < 10 || phoneNumber.length > 20)) {
    errors.phoneNumber = "Phone number must be between 10 and 20 characters.";
  }
  return errors;
}

function toDateInputValue(value?: string | null) {
  if (!value) {
    return "";
  }

  return value.split("T")[0];
}

function formatNullableDate(value?: string | null) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatRole(role?: string) {
  if (!role) {
    return "User";
  }

  return role
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
