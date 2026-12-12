"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { DashboardWelcomeHeader } from "@/components/layout/dashboard-welcome-header";
import { useAuth } from "@/features/auth/hooks/use-auth";

import { adminNavLinks } from "@/features/admin/utils/admin-nav";

const workflows = [
  {
    title: "Accounts and access",
    items: [
      {
        href: "/admin/users",
        description: "Create accounts, update roles, and manage verification.",
      },
      {
        href: "/admin/reviewer-categories",
        description: "Set which course categories each reviewer can review.",
      },
    ],
  },
  {
    title: "Catalog and transactions",
    items: [
      {
        href: "/admin/categories",
        description: "Manage category order, hierarchy, and visibility.",
      },
      {
        href: "/admin/payments",
        description: "Look up learner payments and transaction status.",
      },
    ],
  },
];

export function AdminDashboardClient() {
  const { user } = useAuth();

  return (
    <div className="grid min-w-0 gap-4">
      <div className="[&_h2]:text-lg [&_h2]:leading-tight [&_p]:text-sm [&_p]:leading-6">
        <DashboardWelcomeHeader
          compact
          role="ADMIN"
          userName={user?.fullName}
          userRole="ADMIN"
        />
      </div>
      <div className="grid min-w-0 gap-4 @3xl:grid-cols-2">
        {workflows.map(({ title, items }) => (
          <section
            key={title}
            className="grid min-w-0 grid-rows-[auto_1fr] rounded-xl border border-border bg-card"
          >
            <h3 className="border-b border-border px-4 py-3 font-semibold">
              {title}
            </h3>
            <ul className="grid auto-rows-fr divide-y divide-border">
              {items.map(({ href, description }) => {
                const section = adminNavLinks.find(
                  (item) => item.href === href,
                );
                return (
                  <li key={href}>
                    <Link
                      className="group flex h-full min-h-11 min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      href={href}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-primary underline-offset-4 group-hover:underline">
                          {section?.label}
                        </span>
                        <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">
                          {description}
                        </span>
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
