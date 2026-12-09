import type { PublicNavLink } from "@/components/layout/public-navbar/nav-link";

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
        { href: "/profile", label: "Edit profile" },
        { href: "/forgot-password", label: "Forgot password" },
      ],
    },
  ],
} satisfies { brand: string; groups: HomeFooterGroup[] };
