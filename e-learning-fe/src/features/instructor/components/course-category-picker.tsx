"use client";

import { ChevronDown, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  formatCategoryLabel,
  type CategoryOption,
} from "../utils/category-options";

export function CourseCategoryPicker({
  id,
  options,
  value,
  onChange,
  loading,
  disabled,
  fieldClassName,
}: {
  id: string;
  options: CategoryOption[];
  value: string;
  onChange: (value: string) => void;
  loading: boolean;
  disabled?: boolean;
  fieldClassName: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const expanded = open && !disabled && !loading;
  const search = query.trim().toLowerCase();
  const matches = options.filter((option) =>
    option.name.toLowerCase().includes(search),
  );
  const selected = options.find((option) => option.id === value);

  useEffect(() => {
    if (!expanded) return;
    input.current?.focus();
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);

  function closePicker() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      className="relative"
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          event.preventDefault();
          closePicker();
        }
      }}
    >
      <label className="text-sm font-medium" htmlFor={id}>
        Category
      </label>
      <button
        aria-controls={expanded ? `${id}-options` : undefined}
        aria-expanded={expanded}
        className={`${fieldClassName} flex items-center justify-between gap-2 text-left`}
        disabled={disabled || loading}
        id={id}
        ref={trigger}
        type="button"
        onClick={() => {
          setQuery("");
          setOpen(!expanded);
        }}
      >
        <span>
          {loading ? "Loading..." : (selected?.name ?? "Choose category")}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
      </button>
      {expanded && (
        <div
          className="absolute inset-x-0 top-full z-20 mt-1 min-w-0 rounded-md border border-border bg-card p-2 text-card-foreground shadow-lg"
          id={`${id}-options`}
        >
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
            />
            <input
              aria-label="Search categories"
              className="min-h-11 w-full rounded-md border border-border bg-background py-2 pl-9 pr-2 text-base"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
              placeholder="Search categories"
              ref={input}
              type="search"
              value={query}
            />
          </div>
          {matches.length ? (
            <ul className="mt-1 max-h-56 overflow-y-auto overscroll-contain">
              {matches.map((option) => (
                <li key={option.id}>
                  <button
                    aria-pressed={
                      option.isLeaf ? option.id === value : undefined
                    }
                    className="min-h-10 w-full rounded-md px-3 py-2 text-left hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-muted disabled:cursor-default disabled:text-muted-foreground"
                    disabled={!option.isLeaf}
                    onClick={() => {
                      onChange(option.id);
                      closePicker();
                    }}
                    style={{
                      paddingInlineStart: `${0.75 + option.depth * 0.75}rem`,
                    }}
                    type="button"
                  >
                    {formatCategoryLabel(option)}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p
              className="px-3 py-2 text-sm text-muted-foreground"
              role="status"
            >
              No matching categories.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
