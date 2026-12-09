import { apiRequest } from "@/lib/api/client";

import type {
  ReplaceReviewerCategoryAuthorizationsPayload,
  ReviewerCategoryAuthorizations,
} from "../types/admin-reviewer-category";

export function getAdminReviewerCategories(
  reviewerId: string,
  accessToken: string,
) {
  return apiRequest<ReviewerCategoryAuthorizations>(
    `/admin/courses/reviewers/${reviewerId}/categories`,
    { accessToken, method: "GET" },
  );
}

export function replaceAdminReviewerCategories(
  reviewerId: string,
  payload: ReplaceReviewerCategoryAuthorizationsPayload,
  accessToken: string,
) {
  return apiRequest<ReviewerCategoryAuthorizations>(
    `/admin/courses/reviewers/${reviewerId}/categories`,
    { accessToken, body: payload, method: "PUT" },
  );
}
