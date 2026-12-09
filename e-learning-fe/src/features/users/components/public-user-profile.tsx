import type { UserRole } from "@/features/auth/types/auth";
import type { PublicUserProfile } from "../types/public-user";
import { ProfileAvatar } from "./profile-avatar";

type PublicUserProfileProps = {
  profile: PublicUserProfile;
};

const roleLabels: Record<UserRole, string> = {
  ADMIN: "Administrator",
  INSTRUCTOR: "Instructor",
  LEARNER: "Learner",
  REVIEWER: "Course reviewer",
};

export function PublicUserProfileView({ profile }: PublicUserProfileProps) {
  const memberSince = formatDate(profile.createdAt);
  return (
    <article className="rounded-xl border border-border bg-card">
      <header className="flex flex-wrap gap-x-8 gap-y-6 p-5 sm:items-center sm:justify-between sm:p-8">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
          <ProfileAvatar name={profile.fullName} src={profile.avatarUrl} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">
              {roleLabels[profile.role]}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
              {profile.fullName}
            </h1>
            {profile.headline && (
              <p className="mt-2 text-base leading-6 text-ink-muted [overflow-wrap:anywhere]">
                {profile.headline}
              </p>
            )}
          </div>
        </div>
        <dl className="w-full border-t border-border pt-4 text-sm sm:flex sm:w-auto sm:flex-col sm:justify-center sm:self-stretch sm:border-t-0 sm:border-l sm:py-2 sm:pl-6">
          <dt className="text-ink-muted">Member since</dt>
          <dd className="mt-1 font-medium tabular-nums">
            <time dateTime={profile.createdAt}>{memberSince}</time>
          </dd>
        </dl>
      </header>

      {profile.bio && (
        <section
          aria-labelledby="profile-details-heading"
          className="grid gap-3 border-t border-border px-5 py-6 sm:grid-cols-[6.25rem_minmax(0,1fr)] sm:gap-0 sm:px-8 sm:py-7"
        >
          <h2 className="text-base font-semibold" id="profile-details-heading">
            About
          </h2>
          <p className="max-w-[68ch] whitespace-pre-wrap text-base leading-7 text-ink-muted [overflow-wrap:anywhere]">
            {profile.bio}
          </p>
        </section>
      )}
    </article>
  );
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
