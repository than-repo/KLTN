import type { Metadata } from "next";
import { CourseCertificatePanel } from "@/features/assessments/components/course-certificate-panel";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";

export const metadata: Metadata = {
  title: "Course Certificate | E-Learning System",
};

export default async function CourseCertificatePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;

  return (
    <RoleProtectedRoute allowedRoles={["LEARNER"]} fallbackHref="/courses">
      <main className="wrap w-full py-7 sm:py-10">
        <CourseCertificatePanel courseId={courseId} />
      </main>
    </RoleProtectedRoute>
  );
}
