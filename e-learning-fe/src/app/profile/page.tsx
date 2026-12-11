import type { Metadata } from "next";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { EditProfileForm } from "@/features/users/components/edit-profile-form";

export const metadata: Metadata = {
  title: "Edit Profile | E-Learning System",
  description: "Update your personal information and profile photo.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ProfilePage() {
  return (
    <LearningLibraryShell compact page="profile" title="Edit profile">
      <ProtectedRoute>
        <section aria-label="Profile details">
          <div className="wrap learning-wrap py-5 sm:py-7">
            <EditProfileForm />
          </div>
        </section>
      </ProtectedRoute>
    </LearningLibraryShell>
  );
}
