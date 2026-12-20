import type { ReactNode } from "react";
import { Search } from "lucide-react";

export const field =
  "min-h-11 min-w-0 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function TableSearch({
  placeholder,
  maxLength = 150,
  value,
  onChange,
}: {
  placeholder: string;
  maxLength?: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative flex min-w-0 items-center">
      <Search
        className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
        aria-hidden
      />
      <input
        className={field + " pl-10"}
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function TableToolbar({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grid min-w-0 items-center gap-3 border-b border-border p-3 @md:p-4 ${className}`}
    >
      {children}
    </div>
  );
}
