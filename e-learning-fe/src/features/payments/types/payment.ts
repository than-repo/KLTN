import type { PaginationMeta } from "@/features/courses/types/course";

export type SepayLocale = "vn" | "en";

export type CreateSepayPaymentInput = {
  courseId: string;
};

export type SepayCheckoutForm = {
  actionUrl: string;
  method: string;
  fields: Record<string, string>;
};

export type CreateSepayPaymentResult = {
  amount: number;
  paymentId: string;
  txnRef: string;
  checkoutForm: SepayCheckoutForm;
};

export type SepayPendingPayment = {
  amount: number;
  paymentId: string;
  txnRef: string | null;
};

export type CreateSimulationPaymentInput = {
  courseId: string;
};

export type PaymentMethod = "SEPAY" | "SIMULATION" | "VNPAY" | "PAYOS";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED";

export type PaymentResponse = {
  amount: number;
  createdAt: string;
  courseId: string;
  currency: string;
  id: string;
  paidAt: string | null;
  paymentMethod: PaymentMethod;
  provider: string;
  providerPaymentId: string | null;
  status: PaymentStatus;
  txnRef: string | null;
  updatedAt: string;
  userId: string;
};

export type ActiveCheckoutPayment = PaymentResponse & {
  status: "PENDING" | "PAID";
};

export type SepayReturnStatus =
  | "success"
  | "failed"
  | "pending"
  | "already_paid"
  | "cancelled"
  | "expired"
  | "unknown";

export type SepayReturnResult = {
  payment: PaymentResponse;
  status: SepayReturnStatus;
};

export type SimulationPaymentStatus =
  | "pending"
  | "success"
  | "failed"
  | "already_paid";

export type SimulationPaymentResult = {
  payment: PaymentResponse;
  status: SimulationPaymentStatus;
};

export interface PaymentHistoryCourse {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
}

export interface PaymentHistoryItem {
  id: string;
  userId?: string;
  userFullName?: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
  course: PaymentHistoryCourse;
}

export type PaymentHistoryScope = "admin" | "me";

export type PaymentHistoryQuery = {
  limit?: number;
  page?: number;
};

export interface GetPaymentsResponse {
  data: PaymentHistoryItem[];
  meta: PaginationMeta;
}
