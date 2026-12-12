import { apiRequest } from "@/lib/api/client";
import { getSpringApiBaseUrl } from "@/lib/config/env";

export type PromotionCourse = {
  id: string;
  title: string;
  price: number | null;
};

export type Promotion = {
  id: string;
  name: string;
  courses: PromotionCourse[];
  discountPercent: number;
  startsAt: string;
  endsAt: string;
  status: "SCHEDULED" | "ACTIVE" | "ENDED" | "CANCELLED";
};

export type PromotionPage = {
  items: Promotion[];
  page: number;
  hasNext: boolean;
};

type PromotionInput = {
  name: string;
  courseIds: string[];
  discountPercent: number;
  startsAt: string | null;
  endsAt: string;
};

function promotionsUrl() {
  return `${getSpringApiBaseUrl()}/api/instructor/promotions`;
}

export function getPromotionCourses(accessToken: string, signal: AbortSignal) {
  return apiRequest<PromotionCourse[]>(`${promotionsUrl()}/courses`, {
    accessToken,
    cache: "no-store",
    signal,
  });
}

export function getPromotions(
  page: number,
  accessToken: string,
  signal: AbortSignal,
) {
  const query = new URLSearchParams({ page: String(page), size: "10" });
  return apiRequest<PromotionPage>(`${promotionsUrl()}?${query}`, {
    accessToken,
    cache: "no-store",
    signal,
  });
}

export function savePromotion(
  accessToken: string,
  body: PromotionInput,
  promotionId?: string,
) {
  const url = promotionsUrl();
  return apiRequest<Promotion>(
    promotionId ? `${url}/${encodeURIComponent(promotionId)}` : url,
    {
      accessToken,
      body,
      method: promotionId ? "PUT" : "POST",
    },
  );
}

export function cancelPromotion(promotionId: string, accessToken: string) {
  return apiRequest<void>(
    `${promotionsUrl()}/${encodeURIComponent(promotionId)}`,
    {
      accessToken,
      method: "DELETE",
    },
  );
}
