import type { CurrentUser } from "@/features/auth/types/auth";

export type UserProfile = CurrentUser & {
  bio?: string | null;
  headline?: string | null;
};

export type ProfileGender = NonNullable<CurrentUser["gender"]>;

export type UpdateProfileInput = {
  avatarUrl?: string | null;
  bio?: string | null;
  dateOfBirth?: string | null;
  fullName?: string;
  gender?: ProfileGender | null;
  headline?: string | null;
  phoneNumber?: string | null;
};
