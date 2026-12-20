import { DataTable } from "@/components/ui/data-table";
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleX,
  Eye,
  FilePenLine,
} from "lucide-react";
import { IconBadge } from "@/components/ui/badge";
import { IconActionButton } from "@/components/ui/row-actions";
import type {
  ReviewDecisionStatus,
  ReviewHistoryItem,
} from "../types/reviewer";
import { getReviewerDecisionVariant } from "../utils/reviewer-format";

export const decisions = {
  APPROVED: { label: "Approved", icon: CircleCheck },
  CHANGES_REQUESTED: { label: "Changes requested", icon: FilePenLine },
  REJECTED: { label: "Rejected", icon: CircleX },
};

export function DecisionIcon({ status }: { status: ReviewDecisionStatus }) {
  const { icon: Icon, label } = decisions[status];
  return (
    <IconBadge
      label={label}
      variant={getReviewerDecisionVariant(status)}
      icon={<Icon className="size-4" />}
    />
  );
}

const date = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const time = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});

function Timestamp({ value }: { value: string }) {
  const instant = new Date(value);
  return (
    <time dateTime={value} className="tabular-nums">
      {date.format(instant)}
      <span className="mt-0.5 block text-xs text-muted-foreground">
        {time.format(instant)}
      </span>
    </time>
  );
}

export function ReviewHistoryTable({
  rows,
  descending,
  onSort,
  onView,
}: {
  rows: ReviewHistoryItem[];
  descending: boolean;
  onSort: () => void;
  onView: (id: string) => void;
}) {
  const Arrow = descending ? ArrowDown : ArrowUp;
  return (
    <DataTable
      caption="Course review decisions"
      header={
        <>
          <th scope="col" className="px-3 font-semibold @md:px-4">
            <span className="hidden @md:inline">Course</span>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1 @md:hidden"
              onClick={onSort}
              aria-label="Sort by review date"
            >
              Reviewed <Arrow className="size-3.5" aria-hidden />
            </button>
          </th>
          <th scope="col" className="hidden w-32 font-semibold @3xl:table-cell">
            Claimed
          </th>
          <th
            scope="col"
            className="hidden w-32 font-semibold @md:table-cell"
            aria-sort={descending ? "descending" : "ascending"}
          >
            <button
              className="inline-flex min-h-11 items-center gap-1 hover:text-primary focus-visible:outline-ring"
              onClick={onSort}
              type="button"
            >
              Reviewed <Arrow aria-hidden className="size-3.5" />
            </button>
          </th>
          <th scope="col" className="w-16 text-center font-semibold @md:w-24">
            Decision
          </th>
          <th scope="col" className="w-14 text-center font-semibold @md:w-20">
            Action
          </th>
        </>
      }
    >
      {rows.map((row) => (
        <tr key={row.reviewId}>
          <th
            scope="row"
            className="px-3 @md:px-4 py-3.5 text-left font-semibold wrap-anywhere"
          >
            {row.title}
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {row.instructors.join(", ") || "Instructor unavailable"}
            </span>
            <time
              dateTime={row.reviewedAt}
              className="mt-1 block text-xs font-normal text-muted-foreground @md:hidden"
            >
              {date.format(new Date(row.reviewedAt))} ·{" "}
              {time.format(new Date(row.reviewedAt))}
            </time>
          </th>
          <td className="hidden text-muted-foreground @3xl:table-cell">
            <Timestamp value={row.submittedAt} />
          </td>
          <td className="hidden @md:table-cell">
            <Timestamp value={row.reviewedAt} />
          </td>
          <td className="text-center">
            <DecisionIcon status={row.reviewStatus} />
          </td>
          <td className="text-center">
            <IconActionButton
              className="[&>span:last-child]:right-0 [&>span:last-child]:left-auto [&>span:last-child]:translate-x-0"
              label="View review"
              icon={<Eye className="size-4" aria-hidden />}
              onClick={() => onView(row.reviewId)}
            />
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
