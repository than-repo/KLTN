import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import type { CourseInstructorSummary } from "../types/course";

type InstructorLinksProps = {
  className?: string;
  compact?: boolean;
  instructors: (CourseInstructorSummary & { avatarUrl?: string | null })[];
  onDark?: boolean;
  showAvatar?: boolean;
  avatarSize?: "sm" | "md" | "lg" | "xl";
};

export function InstructorLinks({
  className,
  compact = false,
  instructors,
  onDark = false,
  showAvatar = false,
  avatarSize = "sm",
}: InstructorLinksProps) {
  if (instructors.length === 0) {
    return <span className={className}>Not assigned</span>;
  }

  const linkClassName = onDark
    ? "font-semibold text-primary-on-dark underline-offset-4 hover:underline"
    : "font-semibold text-primary underline-offset-4 hover:underline";

  if (compact) {
    return (
      <span
        className={`flex items-baseline justify-end gap-1 ${className ?? ""}`}
      >
        {instructors.map((instructor) => (
          <Link
            className={`min-w-0 truncate ${linkClassName}`}
            href={`/users/${encodeURIComponent(instructor.id)}`}
            key={instructor.id}
            title={instructor.fullName}
          >
            {instructor.fullName}
          </Link>
        ))}
      </span>
    );
  }

  return (
    <span className={className}>
      {instructors.map((instructor, index) => (
        <span key={instructor.id} className="flex items-center gap-1">
          {index > 0 ? ", " : null}
          {showAvatar && instructor.avatarUrl && (
            <Avatar
              src={instructor.avatarUrl}
              alt={`${instructor.fullName}'s profile picture`}
              fallback={instructor.fullName}
              size={avatarSize}
            />
          )}
          <Link
            className={linkClassName}
            href={`/users/${encodeURIComponent(instructor.id)}`}
          >
            {instructor.fullName}
          </Link>
        </span>
      ))}
    </span>
  );
}
