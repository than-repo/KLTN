"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { adminNavLinks } from "../utils/admin-nav";

export function AdminSidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = adminNavLinks.find((item) => item.href === pathname);

  return (
    <aside
      className="min-w-0 rounded-xl border border-border bg-card p-2 lg:sticky lg:top-20"
      aria-label="Admin workspace navigation"
    >
      <p className="hidden px-3 pt-2 pb-2 text-sm font-semibold text-muted-foreground lg:block">
        Administration
      </p>
      <button
        aria-controls="admin-sections"
        aria-expanded={open}
        aria-label={`Admin navigation, current section: ${current?.label ?? "Overview"}`}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <span>{current?.label ?? "Overview"}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <nav
        aria-label="Admin sections"
        className={open ? "grid gap-1" : "hidden gap-1 lg:grid"}
        id="admin-sections"
      >
        {adminNavLinks.map(({ href, icon: Icon, label }) => {
          const active = href === pathname;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "font-bold text-primary before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary" : "font-semibold text-foreground"}`}
              href={href}
              key={href}
              onClick={() => setOpen(false)}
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
