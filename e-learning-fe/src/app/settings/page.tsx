import type { Metadata } from "next";

import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { SettingsTabs } from "@/features/settings/components/settings-tabs";

export const metadata: Metadata = {
  title: "Account Settings | E-Learning System",
  description: "Manage your account settings, security, and appearance.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function SettingsPage() {
  return (
    <LearningLibraryShell compact page="settings" title="Account settings">
      <ProtectedRoute>
        <section aria-label="Settings">
          <div className="wrap learning-wrap py-5 sm:py-7">
            <SettingsTabs />
          </div>
        </section>
      </ProtectedRoute>
    </LearningLibraryShell>
  );
}
