import type { Metadata } from "next";

import { WishlistPageContent } from "@/features/wishlist/components/wishlist-page-content";
import { LearningLibraryShell } from "../_components/learning-library-shell";

export const metadata: Metadata = {
  title: "Wishlist | E-Learning System",
  description: "View and manage the courses you saved to your wishlist.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function WishlistPage() {
  return (
    <LearningLibraryShell page="wishlist" title="Wishlist">
      <WishlistPageContent />
    </LearningLibraryShell>
  );
}
