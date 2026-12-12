import { ChevronLeft, ChevronRight } from "lucide-react";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export const adminPrimaryButton = `${buttonBase} bg-primary text-primary-foreground hover:bg-primary-focus`;
export const adminSecondaryButton = `${buttonBase} border border-border bg-card text-primary hover:bg-muted`;
export const adminDangerButton = `${buttonBase} border border-border bg-card text-danger hover:border-danger/40 hover:bg-danger/10`;
export const adminField =
  "min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground";

const arrowClass =
  "grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary enabled:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export function AdminPagination({
  summary,
  page,
  totalPages,
  onPageChange,
}: {
  summary?: string;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1 && !summary) return null;

  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
      <div aria-live="polite" className="min-w-0 text-sm text-muted-foreground">
        {summary ? <p>{summary}</p> : null}
        {totalPages > 1 ? (
          <p className="text-xs tabular-nums">
            Page {page} of {totalPages}
          </p>
        ) : null}
      </div>
      {totalPages > 1 ? (
        <nav aria-label="List pagination" className="flex shrink-0 gap-2">
          <button
            aria-label="Previous page"
            className={arrowClass}
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            title="Previous page"
            type="button"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button
            aria-label="Next page"
            className={arrowClass}
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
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
