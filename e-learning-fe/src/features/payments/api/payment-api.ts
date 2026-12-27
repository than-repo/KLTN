import { ApiError, apiRequest } from "@/lib/api/client";
import { getSpringApiBaseUrl } from "@/lib/config/env";

import type {
  ActiveCheckoutPayment,
  CreateSepayPaymentInput,
  CreateSepayPaymentResult,
  CreateSimulationPaymentInput,
  SimulationPaymentResult,
  SepayReturnResult,
  GetPaymentsResponse,
  PaymentHistoryQuery,
  PaymentHistoryScope,
} from "../types/payment";

const paymentDevHeaders: HeadersInit = { "ngrok-skip-browser-warning": "true" };

function springPaymentUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getSpringApiBaseUrl()}/api/payments${normalizedPath}`;
}

export async function getInvoicePdf(
  paymentId: string,
  token: string,
  signal: AbortSignal,
) {
  const response = await fetch(
    springPaymentUrl(`/${encodeURIComponent(paymentId)}/invoice`),
    {
      headers: { ...paymentDevHeaders, Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    },
  ).catch(() => {
    throw new Error("Could not reach the payment service. Try again.");
  });
  if (response.status === 401) throw new Error("Sign in again to download your invoice.");
  if (response.status === 403 || response.status === 404)
    throw new Error("This invoice is unavailable for your account.");
  if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf"))
    throw new Error("Could not download the invoice. Try again.");
  const blob = await response.blob();
  if ((await blob.slice(0, 5).text()) !== "%PDF-")
    throw new Error("Invalid PDF. Please retry the download.");
  return blob;
}

type CheckoutAttempt = { key: string; target: string };
type SepayRetry = { operation: "create" | "replace"; target: string };

function readCheckoutAttempt(storageKey: string): CheckoutAttempt | null {
  try {
    const value = sessionStorage.getItem(storageKey);
    return value ? (JSON.parse(value) as CheckoutAttempt) : null;
  } catch {
    return null;
  }
}

function getCheckoutKey(storageKey: string, target: string) {
  const previous = readCheckoutAttempt(storageKey);
  if (previous?.target === target) return previous.key;

  const key = crypto.randomUUID();
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ key, target }));
  } catch {
    // The in-flight retry can still reuse the key when storage is unavailable.
  }
  return key;
}

function clearCheckoutKey(storageKey: string, key: string) {
  try {
    if (readCheckoutAttempt(storageKey)?.key === key) {
      sessionStorage.removeItem(storageKey);
    }
  } catch {
    // Storage can be disabled by the browser.
  }
}

function checkoutStorageKey(learnerId: string, operation: string, scope: string) {
  return `checkout-idempotency:${learnerId}:${operation}:${scope}`;
}

export function getSepayRetry(learnerId: string, courseId: string): SepayRetry | null {
  const replacement = readCheckoutAttempt(checkoutStorageKey(learnerId, "sepay-replace", courseId));
  if (replacement) return { operation: "replace", target: replacement.target };

  const creation = readCheckoutAttempt(checkoutStorageKey(learnerId, "sepay-create", courseId));
  return creation ? { operation: "create", target: courseId } : null;
}

async function checkoutMutation<T>(
  path: string,
  accessToken: string,
  learnerId: string,
  operation: string,
  target: string,
  body?: unknown,
  scope = target,
) {
  const storageKey = checkoutStorageKey(learnerId, operation, scope);
  const key = getCheckoutKey(storageKey, target);
  const submit = async () => {
    const result = await apiRequest<T | null>(springPaymentUrl(path), {
      accessToken,
      body,
      method: "POST",
      headers: { ...paymentDevHeaders, "Idempotency-Key": key },
    });
    if (result === null) {
      throw new ApiError({ message: "Payment response was incomplete.", statusCode: 408 });
    }
    return result;
  };

  try {
    const result = await submit().catch((error: unknown) => {
      if (error instanceof TypeError || (error instanceof ApiError && error.statusCode === 408)) {
        return submit();
      }
      throw error;
    });
    clearCheckoutKey(storageKey, key);
    return result;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.statusCode < 500 &&
      ![401, 408, 429].includes(error.statusCode)
    ) {
      clearCheckoutKey(storageKey, key);
    }
    throw error;
  }
}

export function createSepayPayment(
  input: CreateSepayPaymentInput,
  accessToken: string,
  learnerId: string,
) {
  return checkoutMutation<CreateSepayPaymentResult>(
    "/sepay/create-payment",
    accessToken,
    learnerId,
    "sepay-create",
    input.courseId,
    input,
  );
}

export function getActiveCheckoutPayment(courseId: string, accessToken: string) {
  const params = new URLSearchParams({ courseId });
  return apiRequest<ActiveCheckoutPayment | null>(
    springPaymentUrl(`/checkout/active?${params.toString()}`),
    { accessToken, cache: "no-store", headers: paymentDevHeaders },
  );
}

export function recoverCheckoutEnrollment(courseId: string, accessToken: string) {
  const params = new URLSearchParams({ courseId });
  return apiRequest<null>(
    springPaymentUrl(`/checkout/enrollment?${params.toString()}`),
    { accessToken, method: "POST", headers: paymentDevHeaders },
  );
}

export function replaceSepayPayment(
  paymentId: string,
  accessToken: string,
  learnerId: string,
  courseId: string,
) {
  return checkoutMutation<CreateSepayPaymentResult>(
    `/sepay/${encodeURIComponent(paymentId)}/replace`,
    accessToken,
    learnerId,
    "sepay-replace",
    paymentId,
    undefined,
    courseId,
  );
}

export function verifySepayReturn(queryString: string) {
  const suffix = queryString ? `?${queryString}` : "";

  return apiRequest<SepayReturnResult>(
    springPaymentUrl(`/sepay/return${suffix}`),
    {
      method: "GET",
      cache: "no-store",
      headers: paymentDevHeaders,
    },
  );
}

export function createSimulationPayment(
  input: CreateSimulationPaymentInput,
  accessToken: string,
  learnerId: string,
) {
  return checkoutMutation<SimulationPaymentResult>(
    "/simulation/create-payment",
    accessToken,
    learnerId,
    "simulation-create",
    input.courseId,
    input,
  );
}

export function confirmSimulationPayment(
  paymentId: string,
  accessToken: string,
  learnerId: string,
) {
  return checkoutMutation<SimulationPaymentResult>(
    `/simulation/${encodeURIComponent(paymentId)}/confirm`,
    accessToken,
    learnerId,
    "simulation-confirm",
    paymentId,
  );
}

export function failSimulationPayment(
  paymentId: string,
  accessToken: string,
  learnerId: string,
) {
  return checkoutMutation<SimulationPaymentResult>(
    `/simulation/${encodeURIComponent(paymentId)}/fail`,
    accessToken,
    learnerId,
    "simulation-fail",
    paymentId,
  );
}

export function getPaymentHistory(
  scope: PaymentHistoryScope,
  query: PaymentHistoryQuery,
  accessToken: string,
  signal: AbortSignal,
) {
  return apiRequest<GetPaymentsResponse>(
    springPaymentUrl(`/${scope}${buildPaymentHistoryQueryString(query)}`),
    {
      method: "GET",
      accessToken,
      signal,
    },
  );
}

function buildPaymentHistoryQueryString(query: PaymentHistoryQuery) {
  const params = new URLSearchParams();

  if (query.page !== undefined && query.page !== null) {
    params.set("page", String(query.page));
  }

  if (query.limit !== undefined && query.limit !== null) {
    params.set("limit", String(query.limit));
  }

  const queryString = params.toString();

  return queryString ? `?${queryString}` : "";
}
