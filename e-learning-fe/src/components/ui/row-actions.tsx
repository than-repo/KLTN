"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";

const baseIconButton =
  "group relative inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-fine:min-h-9 pointer-fine:min-w-9";

const neutralIconButton =
  "border-border bg-card text-foreground hover:border-primary hover:bg-muted/60 hover:text-primary";

const dangerIconButton =
  "border-danger/30 bg-card text-danger hover:border-danger/60 hover:bg-danger/10";

const tooltipClassName =
  "pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100";

export function IconActionButton({
  className = "",
  danger = false,
  disabled = false,
  icon,
  label,
  onClick,
}: {
  className?: string;
  danger?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={`${baseIconButton} ${danger ? dangerIconButton : neutralIconButton} ${className}`}
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      <span aria-hidden="true" className="inline-flex items-center justify-center">
        {icon}
      </span>
      <span aria-hidden="true" className={tooltipClassName}>
        {label}
      </span>
    </button>
  );
}

export type RowActionMenuItem = {
  danger?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
};

export function RowActionMenu({
  items,
  label = "More actions",
}: {
  items: RowActionMenuItem[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative inline-flex" ref={containerRef}>
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className={`${baseIconButton} ${neutralIconButton}`}
        onClick={() => setOpen((prev) => !prev)}
        title={label}
        type="button"
      >
        <MoreHorizontal aria-hidden="true" className="size-4" />
        {!open ? (
          <span aria-hidden="true" className={tooltipClassName}>
            {label}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute right-0 top-full z-40 mt-1 min-w-40 rounded-lg border border-border bg-card p-1 shadow-lg"
          id={menuId}
          role="menu"
        >
          {items.map((item) => (
            <button
              className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                item.danger
                  ? "text-danger hover:bg-danger/10"
                  : "text-foreground hover:bg-muted"
              }`}
              disabled={item.disabled}
              key={item.label}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              role="menuitem"
              type="button"
            >
              <span aria-hidden="true" className="inline-flex shrink-0">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
