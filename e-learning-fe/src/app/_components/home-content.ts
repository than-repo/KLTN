import type { PublicNavLink } from "@/components/layout/public-navbar/nav-link";
import { policyLinks } from "../policies/links";

export type HomeAction = { href: string; label: string };
export type HomeFooterGroup = { title: string; links: HomeAction[] };

export const brandLabel = "E-Learning System";
export const navLinks: PublicNavLink[] = [
  { href: "/courses", label: "Courses" },
];

export const footerContent = {
  brand: brandLabel,
  groups: [
    {
      title: "Explore",
      links: [
        { href: "/courses", label: "Courses" },
        { href: "#categories", label: "Categories" },
        { href: "/my-courses", label: "My Courses" },
        { href: "/auth?mode=register", label: "Register" },
      ],
    },
    {
      title: "Account",
      links: [
        { href: "/auth", label: "Login" },
        { href: "/settings", label: "Settings" },
        { href: "/my-payments", label: "My Payments" },
        { href: "/forgot-password", label: "Forgot password" },
      ],
    },
    { title: "Policies", links: policyLinks },
  ],
} satisfies { brand: string; groups: HomeFooterGroup[] };
