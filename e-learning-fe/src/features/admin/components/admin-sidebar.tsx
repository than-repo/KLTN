"use client";

import { usePathname } from "next/navigation";

import { WorkspaceSidebar } from "@/components/layout/workspace-sidebar";
import { adminNavLinks } from "../utils/admin-nav";

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <WorkspaceSidebar
      activeHref={pathname}
      links={adminNavLinks}
      title="Administration"
    />
  );
}
