import { formatEnumLabel } from "@/lib/format-enum-label";

const paymentMethodLabels = new Map([
  ["SEPAY", "SePay"],
  ["SIMULATION", "Simulation"],
  ["VNPAY", "VNPay"],
]);

export function formatPaymentMethod(method?: string | null) {
  const key = method?.trim().toUpperCase() ?? "";
  return paymentMethodLabels.get(key) ?? formatEnumLabel(method);
}
