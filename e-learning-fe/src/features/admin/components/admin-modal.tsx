"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

import { adminSecondaryButton } from "./admin-controls";

type AdminModalProps = {
  children: ReactNode;
  onClose: () => void;
  open: boolean;
  title: string;
};

export function AdminModal({
  children,
  onClose,
  open,
  title,
}: AdminModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-4 text-foreground shadow-xl backdrop:bg-black/50 sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={dialogRef}
    >
      <h2 className="text-lg font-semibold" id={titleId}>
        {title}
      </h2>

      <div className="mt-3 text-sm leading-6 text-muted-foreground">
        {children}
      </div>

      <div className="mt-4 flex justify-end">
        <button
          className={adminSecondaryButton}
          onClick={onClose}
          type="button"
        >
          Close
        </button>
      </div>
    </dialog>
  );
}

type AdminStatusMessageProps = {
  variant: "error" | "success";
};

export function AdminStatusMessage({
  children,
  variant,
}: AdminStatusMessageProps & { children: ReactNode }) {
  const classes =
    variant === "success"
      ? "border border-success/30 bg-success/10 text-success"
      : "border border-danger/30 bg-danger/10 text-danger";

  return (
    <p
      className={`rounded-md px-4 py-3 text-sm leading-6 ${classes}`}
      role={variant === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}
