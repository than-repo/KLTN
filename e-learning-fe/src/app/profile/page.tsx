import type { Metadata } from "next";

import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import { ProtectedRoute } from "@/features/auth/components/protected-route";
import { EditProfileForm } from "@/features/users/components/edit-profile-form";

export const metadata: Metadata = {
  title: "Edit Profile | E-Learning System",
  description: "Update your personal information and profile photo.",
};

const navLinks = [{ href: "/courses", label: "Courses" }];

export default function ProfilePage() {
  return (
    <main className="min-h-screen bg-surface-pearl text-foreground">
      <PublicNavbar brandLabel="E-Learning System" links={navLinks} />

      <ProtectedRoute>
        <section className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
          <header className="mb-6 sm:mb-8">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Edit profile
            </h1>
          </header>

          <EditProfileForm />
        </section>
      </ProtectedRoute>
    </main>
  );
}
