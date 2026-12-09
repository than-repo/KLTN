import type { Metadata } from "next";

import { HomePage } from "./_components/home-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Online Courses | E-Learning System",
  description: "Browse published online courses by topic and level.",
  openGraph: {
    title: "Online Courses | E-Learning System",
    description: "Browse published online courses by topic and level.",
    type: "website",
  },
  other: { "page-type": "software", "site-kind": "software" },
};

export default async function Home() {
  return <HomePage />;
}
