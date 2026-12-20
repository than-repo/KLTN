import { CalendarDays, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { field } from "@/components/ui/table-toolbar";

type Range = { from: string; to: string };

function shortDate(value: string) {
  return new Date(value + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

export function ReviewDateRange({
  from,
  to,
  onChange,
}: Range & { onChange: (range: Range) => void }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const label =
    from && to
      ? shortDate(from) + " – " + shortDate(to)
      : from
        ? "From " + shortDate(from)
        : to
          ? "Until " + shortDate(to)
          : "Date range";
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!container.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  function dismiss() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <div
      ref={container}
      className="relative col-span-2 min-w-0 @2xl:col-span-1"
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className={field + " flex items-center gap-2 text-left"}
        type="button"
        aria-expanded={open}
        title={label}
        onClick={() => setOpen(!open)}
      >
        <CalendarDays
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <span className="truncate">{label}</span>
        <ChevronDown className="ml-auto size-4 shrink-0" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 grid w-full gap-3 rounded-xl border border-border bg-card p-4 text-sm shadow-lg @2xl:w-72">
          <label className="grid gap-1">
            From
            <input
              type="date"
              className={field}
              value={from}
              max={to || "9999-12-31"}
              onChange={(e) => onChange({ from: e.target.value, to })}
            />
          </label>
          <label className="grid gap-1">
            To
            <input
              type="date"
              className={field}
              value={to}
              min={from}
              max="9999-12-31"
              onChange={(e) => onChange({ from, to: e.target.value })}
            />
          </label>
          {from && to && from > to && (
            <p className="text-danger">Check the date order.</p>
          )}
          <div className="flex justify-between">
            <button
              className="min-h-11 font-semibold text-primary"
              type="button"
              onClick={() => onChange({ from: "", to: "" })}
            >
              Clear dates
            </button>
            <button
              className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
              type="button"
              onClick={dismiss}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
