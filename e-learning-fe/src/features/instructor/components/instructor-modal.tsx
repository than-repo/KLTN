"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

import { X } from "lucide-react";

type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

type InstructorModalProps = {
  children: ReactNode;
  onClose: () => void;
  open: boolean;
  title: string;
  size?: ModalSize;
};

const sizeClasses: Record<ModalSize, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-3xl",
  full: "max-w-4xl",
};

export function InstructorModal({
  children,
  onClose,
  open,
  title,
  size = "md",
}: InstructorModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const trigger = document.activeElement;
    dialog.showModal();

    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      aria-labelledby={titleId}
      ref={dialogRef}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-lg border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-black/50 ${sizeClasses[size]}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        type="button"
        className="absolute top-4 right-4 inline-flex items-center justify-center rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors focus-visible:outline-2 focus-visible:outline-primary"
        onClick={onClose}
        aria-label="Close modal"
      >
        <X className="size-5" />
      </button>
      <h2 className="pr-8 text-lg font-semibold" id={titleId}>
        {title}
      </h2>

      <div className="mt-3 text-sm leading-6 text-foreground">{children}</div>
    </dialog>
  );
}

type InstructorStatusMessageProps = {
  variant: "error" | "success";
};

export function InstructorStatusMessage({
  children,
  variant,
}: InstructorStatusMessageProps & { children: ReactNode }) {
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
