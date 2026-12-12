"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

type WorkspaceLink = {
  href: string;
  icon: LucideIcon;
  label: string;
};

export function WorkspaceSidebar({
  title,
  links,
  activeHref,
  scroll,
}: {
  title: string;
  links: readonly WorkspaceLink[];
  activeHref: string;
  scroll?: boolean;
}) {
  const menuId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const current = links.find((item) => item.href === activeHref);

  return (
    <aside
      className="min-w-0 rounded-xl border border-border bg-card p-2 lg:sticky lg:top-20"
      aria-label={`${title} navigation`}
    >
      <p className="hidden px-3 py-2 text-sm font-semibold text-muted-foreground lg:block">
        {title}
      </p>
      <button
        aria-controls={menuId}
        aria-expanded={open}
        aria-label={`${title} navigation, current section: ${current?.label ?? title}`}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
        onClick={() => setOpen((value) => !value)}
        ref={toggle}
        type="button"
      >
        <span>{current?.label ?? title}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <nav
        aria-label={`${title} sections`}
        className={open ? "grid gap-1" : "hidden gap-1 lg:grid"}
        id={menuId}
      >
        {links.map(({ href, icon: Icon, label }) => {
          const active = href === activeHref;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "font-bold text-primary before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary" : "font-semibold text-foreground"}`}
              href={href}
              key={href}
              onNavigate={() => {
                setOpen(false);
                if (toggle.current?.getClientRects().length) {
                  toggle.current.focus({ preventScroll: true });
                }
              }}
              scroll={scroll}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
