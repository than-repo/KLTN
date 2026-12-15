import { Star } from "lucide-react";
import type { CourseRating } from "../types/course-feedback";

const ratingFormat = new Intl.NumberFormat("en", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const countFormat = new Intl.NumberFormat("en");

export function CourseRatingLabel({
  averageRating,
  ratingCount,
}: CourseRating) {
  if (averageRating === null || ratingCount === 0) {
    return <span className="text-muted-foreground">No ratings yet</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums">
      <Star
        aria-hidden="true"
        className="shrink-0 fill-current text-amber-600 dark:text-amber-400"
        size={15}
      />
      <span className="font-semibold text-foreground">
        {ratingFormat.format(averageRating)}{" "}
        <span className="sr-only">out of 5</span>
      </span>
      <span className="text-muted-foreground">
        ({countFormat.format(ratingCount)}{" "}
        {ratingCount === 1 ? "rating" : "ratings"})
      </span>
    </span>
  );
}
