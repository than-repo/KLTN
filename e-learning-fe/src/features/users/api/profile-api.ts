import { apiRequest } from "@/lib/api/client";

import type { UpdateProfileInput, UserProfile } from "../types/profile";

export function getMyProfile(accessToken: string) {
  return apiRequest<UserProfile>("/users/me", { accessToken });
}

export function updateMyProfile(
  accessToken: string,
  input: UpdateProfileInput,
) {
  return apiRequest<UserProfile>("/users/me", {
    accessToken,
    body: input,
    method: "PATCH",
  });
}

export async function uploadAvatar(file: File, accessToken: string) {
  const body = new FormData();
  body.append("file", file);

  const { avatarUrl } = await apiRequest<{ avatarUrl: string }>(
    "/upload/avatar",
    {
      accessToken,
      body,
      method: "POST",
      timeoutMs: 30000,
    },
  );
  return avatarUrl;
}
