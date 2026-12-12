import type { Metadata } from "next";

import { ProctoringTest } from "@/features/proctoring/components/proctoring-test";

export const metadata: Metadata = {
  title: "Proctoring Test | E-Learning System",
  description: "Check camera access and monitor a mock assessment session.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function TestPage() {
  return <ProctoringTest />;
}
