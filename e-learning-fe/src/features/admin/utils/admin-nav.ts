import {
  Banknote,
  BookOpen,
  FolderTree,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from "lucide-react";

export const adminNavLinks = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/reviewer-categories", label: "Reviewers", icon: ShieldCheck },
  { href: "/admin/payments", label: "Payments", icon: Banknote },
] as const;
