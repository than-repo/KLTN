"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { getInvoicePdf } from "../api/payment-api";

export function InvoiceDownload({
  paymentId,
  simulated = false,
}: {
  paymentId: string;
  simulated?: boolean;
}) {
  const { accessToken, user } = useAuth();
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => request.current?.abort(), [paymentId, user?.id]);
  if (!accessToken || user?.role !== "LEARNER") return null;

  async function download(token: string) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const pdf = await getInvoicePdf(paymentId, token, controller.signal);
      if (controller.signal.aborted) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(pdf);
      link.download = `invoice-${paymentId}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (err) {
      if (!controller.signal.aborted)
        setError(
          err instanceof Error ? err.message : "Download failed. Try again.",
        );
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  return (
    <div className="mt-1 text-sm">
      <button
        type="button"
        disabled={busy}
        onClick={() => download(accessToken)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-70"
      >
        {busy ? (
          <LoaderCircle aria-hidden size={16} className="animate-spin" />
        ) : (
          <Download aria-hidden size={16} />
        )}
        {busy
          ? "Preparing PDF…"
          : simulated
            ? "Invoice preview (PDF)"
            : "Download invoice (PDF)"}
      </button>
      {error && (
        <p
          role="alert"
          className="max-w-64 whitespace-normal text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}
