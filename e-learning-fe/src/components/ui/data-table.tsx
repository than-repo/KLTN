import type { ReactNode } from "react";

export function TablePanel({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="@container min-w-0 rounded-xl border border-border bg-card"
    >
      {children}
    </section>
  );
}

export function DataTable({
  caption,
  header,
  children,
}: {
  caption: string;
  header: ReactNode;
  children: ReactNode;
}) {
  return (
    <table className="w-full table-fixed text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground [&_th]:h-11 [&_th]:font-semibold">
        <tr>{header}</tr>
      </thead>
      <tbody className="divide-y divide-border [&>tr]:h-[4.25rem] [&>tr]:transition-colors [&>tr:hover]:bg-muted/40 [&>tr:focus-within]:bg-muted/40">
        {children}
      </tbody>
    </table>
  );
}

export function TableEmpty({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="p-10 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function RequestState({
  failed,
  retry,
}: {
  failed?: boolean;
  retry: () => void;
}) {
  return (
    <div
      role={failed ? "alert" : "status"}
      className="flex min-h-28 items-center justify-center gap-3 p-4 text-sm text-muted-foreground"
    >
      {failed ? (
        <>
          Could not load this information.
          <button
            type="button"
            className="min-h-11 font-semibold text-primary underline"
            onClick={retry}
          >
            Try again
          </button>
        </>
      ) : (
        "Loading…"
      )}
    </div>
  );
}
