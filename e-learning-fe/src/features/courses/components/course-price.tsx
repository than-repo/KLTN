import type { CourseOffer } from "../types/course";
import { formatCoursePrice } from "../utils/course-data";

export function CoursePrice({
  price,
  offer,
  className,
}: {
  price?: number | null;
  offer?: CourseOffer;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums ${className ?? ""}`}
    >
      {offer ? (
        <>
          <span className="sr-only">Sale price </span>
          <span className="font-semibold whitespace-nowrap text-primary">
            {formatCoursePrice(offer.salePrice)}
          </span>
          <del className="text-sm font-normal whitespace-nowrap text-muted-foreground">
            <span className="sr-only">Original price </span>
            {formatCoursePrice(offer.originalPrice)}
          </del>
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-primary">
            {offer.discountPercent}% off
          </span>
        </>
      ) : (
        <span className="whitespace-nowrap">{formatCoursePrice(price)}</span>
      )}
    </span>
  );
}
