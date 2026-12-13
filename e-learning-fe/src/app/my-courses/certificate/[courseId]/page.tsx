import { CourseCertificatePanel } from "@/features/assessments/components/course-certificate-panel";
import { RoleProtectedRoute } from "@/features/auth/components/role-protected-route";

export default async function CourseCertificatePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;

  return (
    <RoleProtectedRoute allowedRoles={["LEARNER"]} fallbackHref="/courses">
      <main className="wrap py-8">
        <CourseCertificatePanel courseId={courseId} />
      </main>
    </RoleProtectedRoute>
  );
}
