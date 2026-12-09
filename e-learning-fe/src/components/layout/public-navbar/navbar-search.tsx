import { MAX_COURSE_SEARCH_LENGTH } from "@/features/courses/utils/course-data";

type NavbarSearchProps = {
  className?: string;
  id: string;
  visibleLabel?: boolean;
};

export function NavbarSearch({
  className = "",
  id,
  visibleLabel,
}: NavbarSearchProps) {
  const [pointerFocus, setPointerFocus] = useState(false);

  return (
    <form
      action="/courses"
      className={[
        "flex min-h-11 w-full items-center rounded-pill border border-input bg-muted px-2 transition-colors",
        visibleLabel
          ? ""
          : "focus-within:border-ink-muted focus-within:bg-card",
        className,
      ].join(" ")}
      method="get"
    >
      <div
        className="nav-search__field min-w-0 flex-1"
        onPointerDown={() => setPointerFocus(true)}
      >
        <label
          className={visibleLabel ? "nav-search__label" : "sr-only"}
          htmlFor={id}
        >
          {visibleLabel ? "Course search" : "Search courses"}
        </label>
        <input
          className="course-search-input block w-full min-w-0 bg-transparent px-4 text-sm text-foreground placeholder:text-muted-foreground"
          id={id}
          data-pointer-focus={pointerFocus || undefined}
          maxLength={MAX_COURSE_SEARCH_LENGTH}
          name="search"
          onBlur={() => setPointerFocus(false)}
          placeholder={
            visibleLabel ? "Search by keyword" : "Search for courses"
          }
          type="search"
        />
      </div>
      <button
        className="min-h-8 rounded-pill bg-foreground px-4 text-sm font-semibold text-background transition-transform active:scale-95"
        type="submit"
      >
        Search
      </button>
    </form>
  );
}
import { useState } from "react";
