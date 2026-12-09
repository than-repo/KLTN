import type { UserRole } from "@/features/auth/types/auth";

export type PublicUserProfile = {
  avatarUrl?: string | null;
  bio?: string | null;
  createdAt: string;
  fullName: string;
  headline?: string | null;
  id: string;
  role: UserRole;
};
