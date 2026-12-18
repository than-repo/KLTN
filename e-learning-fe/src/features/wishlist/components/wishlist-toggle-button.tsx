"use client";

import { useState } from "react";

import { useWishlist } from "@/features/wishlist/hooks/use-wishlist";
import type { PublicCourse } from "@/features/courses/types/course";

type WishlistToggleButtonProps = {
  className?: string;
  course: PublicCourse;
  enrollmentChecked?: boolean;
  size?: "sm" | "md";
  showLabel?: boolean;
};

const filledHeartSvg = (
  <svg
    aria-hidden="true"
    className="h-5 w-5"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path
      fillRule="evenodd"
      d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"
      clipRule="evenodd"
    />
  </svg>
);

const outlineHeartSvg = (
  <svg
    aria-hidden="true"
    className="h-5 w-5"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
  </svg>
);

const sizeClasses: Record<"sm" | "md", string> = {
  sm: "size-8 min-h-[32px]",
  md: "size-10 min-h-[40px]",
};

export function WishlistToggleButton({
  className = "",
  course,
  enrollmentChecked = false,
  size = "md",
  showLabel = false,
}: WishlistToggleButtonProps) {
  const {
    canManageWishlist,
    canSaveCourseFromCard,
    isWishlisted,
    loading,
    addToWishlist,
    removeFromWishlist,
  } = useWishlist();
  const [actionError, setActionError] = useState<string | null>(null);

  if (
    !canManageWishlist ||
    (!enrollmentChecked && !canSaveCourseFromCard(course.id))
  ) {
    return null;
  }

  const wishlisted = isWishlisted(course.id);
  const actionLabel = wishlisted ? "Remove from wishlist" : "Save to wishlist";

  async function handleClick() {
    setActionError(null);
    const result = wishlisted
      ? await removeFromWishlist(course.id)
      : await addToWishlist(course.id);

    if (result === null) {
      setActionError("Couldn't update your wishlist. Please try again.");
    }
  }

  const variantClasses = wishlisted
    ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
    : showLabel
      ? "border-border bg-card text-foreground hover:bg-muted"
      : "border-white/80 bg-white/95 text-slate-600 hover:bg-white hover:text-rose-600";
  const buttonText = wishlisted ? "Saved to wishlist" : "Save to wishlist";

  return (
    <div
      className={[showLabel ? "block w-full" : "inline-flex", className].join(
        " ",
      )}
    >
      <button
        type="button"
        aria-pressed={wishlisted}
        aria-label={
          showLabel && wishlisted
            ? `${buttonText}. ${actionLabel}`
            : actionLabel
        }
        aria-busy={loading}
        title={actionLabel}
        disabled={loading}
        onClick={handleClick}
        className={[
          "inline-flex items-center justify-center gap-2 border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait",
          showLabel
            ? "min-h-11 w-full rounded-md px-4 text-sm font-semibold"
            : ["rounded-full shadow-sm", sizeClasses[size]].join(" "),
          variantClasses,
        ].join(" ")}
      >
        {loading && !wishlisted ? (
          <svg
            aria-hidden="true"
            className="h-4 w-4 animate-spin"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
        ) : wishlisted ? (
          filledHeartSvg
        ) : (
          outlineHeartSvg
        )}
        {showLabel ? <span>{buttonText}</span> : null}
      </button>
      {actionError ? (
        <p
          role="alert"
          className={showLabel ? "mt-2 text-sm text-danger" : "sr-only"}
        >
          {actionError}
        </p>
      ) : null}
    </div>
  );
}
