import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

export const secondaryReviewButton =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export const primaryReviewButton =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-focus active:translate-y-px motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

const pageArrow =
  "grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:text-muted-foreground disabled:opacity-50 pointer-fine:size-9";

export function ReviewerListHeading({
  title,
  label,
  search,
  onSearch,
}: {
  title: string;
  label: string;
  search: string;
  onSearch: (value: string) => void;
}) {
  return (
    <div className="grid min-w-0 items-end gap-2 sm:grid-cols-2 sm:gap-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <label className="grid w-full min-w-0 gap-1 text-sm font-medium">
        <span>{label}</span>
        <span className="relative block">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            className="min-h-11 w-full min-w-0 rounded-full border border-border bg-card pr-3 pl-9 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            onChange={(event) => onSearch(event.target.value)}
            type="search"
            value={search}
          />
        </span>
      </label>
    </div>
  );
}

export function ReviewerPagination({
  children,
  loading,
  page,
  totalPages,
  onPrevious,
  onNext,
}: {
  children: ReactNode;
  loading: boolean;
  page: number;
  totalPages: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
      <div aria-live="polite" className="min-w-0 text-sm text-muted-foreground">
        <p>{children}</p>
        {totalPages > 1 ? (
          <p className="mt-0.5 text-xs tabular-nums">
            Page {page} of {totalPages}
          </p>
        ) : null}
      </div>
      {totalPages > 1 ? (
        <nav aria-label="Review list pages" className="flex shrink-0 gap-2">
          <button
            aria-label="Previous page"
            className={pageArrow}
            disabled={loading || page <= 1}
            onClick={onPrevious}
            title="Previous page"
            type="button"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button
            aria-label="Next page"
            className={pageArrow}
            disabled={loading || page >= totalPages}
            onClick={onNext}
            title="Next page"
            type="button"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
