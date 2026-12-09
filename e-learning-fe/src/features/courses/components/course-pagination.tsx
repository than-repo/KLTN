import Link from "next/link";

import type { PaginationMeta, PublicCourseQuery } from "../types/course";
import { buildCourseHref } from "../utils/course-data";

type CoursePaginationProps = {
  meta: PaginationMeta;
  pathname?: string;
  preserveScroll?: boolean;
  query: PublicCourseQuery;
};

export function CoursePagination({
  meta,
  pathname = "/courses",
  preserveScroll = false,
  query,
}: CoursePaginationProps) {
  if (meta.totalPages <= 1) {
    return null;
  }

  const pages = getVisiblePages(meta.page, meta.totalPages);

  return (
    <nav
      aria-label="Course pagination"
      className="flex flex-col items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row"
    >
      <p className="text-sm text-muted-foreground">
        Page {meta.page} of {meta.totalPages}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <PaginationLink
          disabled={!meta.hasPreviousPage}
          href={buildCourseHref(pathname, query, { page: meta.page - 1 })}
          label="Previous"
          scroll={!preserveScroll}
        />
        <div className="hidden items-center gap-2 sm:flex">
          {pages.map((page) => (
            <Link
              aria-current={page === meta.page ? "page" : undefined}
              className={[
                "inline-flex size-9 items-center justify-center rounded-md border text-sm",
                page === meta.page
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-foreground hover:border-primary hover:text-primary",
              ].join(" ")}
              href={buildCourseHref(pathname, query, { page })}
              key={page}
              scroll={!preserveScroll}
            >
              {page}
            </Link>
          ))}
        </div>
        <PaginationLink
          disabled={!meta.hasNextPage}
          href={buildCourseHref(pathname, query, { page: meta.page + 1 })}
          label="Next"
          scroll={!preserveScroll}
        />
      </div>
    </nav>
  );
}

function PaginationLink({
  disabled,
  href,
  label,
  scroll,
}: {
  disabled: boolean;
  href: string;
  label: string;
  scroll: boolean;
}) {
  if (disabled) {
    return (
      <span className="inline-flex min-h-9 items-center justify-center rounded-md border border-border px-4 text-sm text-muted-foreground opacity-60">
        {label}
      </span>
    );
  }

  return (
    <Link
      className="inline-flex min-h-9 items-center justify-center rounded-md border border-border px-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
      href={href}
      scroll={scroll}
    >
      {label}
    </Link>
  );
}

function getVisiblePages(currentPage: number, totalPages: number) {
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  const pages: number[] = [];

  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }

  return pages;
}
