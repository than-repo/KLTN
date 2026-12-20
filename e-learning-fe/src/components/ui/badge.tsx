import type { HTMLAttributes, ReactNode } from "react";

type BadgeVariant =
  | "neutral"
  | "action"
  | "dark"
  | "danger"
  | "success"
  | "warning";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
};

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "border border-border bg-surface-pearl text-ink-muted",
  action: "border border-primary/20 bg-primary/10 text-primary",
  dark: "border border-white/10 bg-white/10 text-white",
  danger: "border border-danger/20 bg-danger/10 text-danger",
  success: "border border-success/30 bg-success/10 text-green-800",
  warning: "border border-warning/30 bg-warning/10 text-amber-900",
};

const tooltipClassName =
  "pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100";

export function Badge({
  children,
  className = "",
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-pill px-3 py-1 text-sm font-normal",
        variantClasses[variant],
        className,
      ].join(" ")}
      {...props}
    >
      {children}
    </span>
  );
}

type IconBadgeProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  icon: ReactNode;
  label: string;
  variant?: BadgeVariant;
};

export function IconBadge({
  className = "",
  icon,
  label,
  variant = "neutral",
  ...props
}: IconBadgeProps) {
  return (
    <span
      aria-label={label}
      className={[
        "group relative inline-flex size-8 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        variantClasses[variant],
        className,
      ].join(" ")}
      role="img"
      tabIndex={0}
      title={label}
      {...props}
    >
      <span
        aria-hidden="true"
        className="inline-flex items-center justify-center"
      >
        {icon}
      </span>
      <span aria-hidden="true" className={tooltipClassName}>
        {label}
      </span>
    </span>
  );
}
