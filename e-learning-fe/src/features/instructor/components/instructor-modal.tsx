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
  fixedLayout?: {
    subtitle: ReactNode;
    navigation: ReactNode;
    footer: ReactNode;
  };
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
  fixedLayout,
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
      className={`fixed inset-0 m-auto w-[calc(100%-2rem)] overscroll-contain rounded-lg border border-border bg-card text-foreground shadow-xl backdrop:bg-black/50 ${fixedLayout ? "h-[min(46rem,calc(100dvh-2rem))] max-w-[50rem] overflow-hidden" : `max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 ${sizeClasses[size]}`}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        type="button"
        className={`absolute inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors focus-visible:outline-2 focus-visible:outline-primary ${fixedLayout ? "right-2 top-2 size-11 sm:right-4" : "top-4 right-4 p-1"}`}
        onClick={onClose}
        aria-label="Close modal"
      >
        <X className="size-5" />
      </button>
      {fixedLayout ? (
        <div className="grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)_auto]">
          <header className="px-4 pt-4 pr-14 sm:px-6 sm:pr-16">
            <h2 className="text-lg font-semibold" id={titleId}>
              {title}
            </h2>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {fixedLayout.subtitle}
            </p>
          </header>
          <div className="mt-2 border-b border-border px-4 sm:px-6">
            {fixedLayout.navigation}
          </div>
          <div className="flex min-h-0 flex-col overflow-hidden px-4 py-3 text-sm leading-6 sm:px-6">
            {children}
          </div>
          <footer className="flex min-h-16 flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-2 sm:px-6">
            {fixedLayout.footer}
          </footer>
        </div>
      ) : (
        <>
          <h2 className="pr-8 text-lg font-semibold" id={titleId}>
            {title}
          </h2>
          <div className="mt-3 text-sm leading-6 text-foreground">
            {children}
          </div>
        </>
      )}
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
